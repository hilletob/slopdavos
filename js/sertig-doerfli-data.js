// The houses of the upper Sertig valley along the Sertigerstrasse (js/sertig-doerfli.js), grouped by hamlet or alp, from
// Sertig Dörfli up to the valley's head: in Sertig Dörfli the houses at Sertigerstrasse 37 and 41, the Restaurant Bergführer
// (39), the alp buildings at 43 to 45 and the barns at 24.1 to 39.2; above it the house on the Egga (35) and the barn on the
// Fuggslücher (39.4); in Sand the holiday house, the alp house and the barns west of the road (30 to 32.1) and the Walserhuus
// Sertig (34) with the farms, stables and chalets east of it (47 to 57.1); below Hinter den Eggen the houses and stables at
// Sertigerstrasse 59 to 65; by the Sutzi and the Chlein Alpa the houses, huts and barns at Sertigerstrasse 36 to 46.2; and
// the two high alp buildings on the Witibärgmeder (Stadleralpaweg 23.1) and above the Gaschurnawald (Gaschurnaweg 20): the
// round's buildings (yg-a … yg-zu) by hand in one module, the hut at Sertigerstrasse 43 with the alp building whose batch
// holds it. Each its surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the browser module and
// the tests. (The church of Sertig and the houses at Sertigerstrasse 22 to 24 are js/sertigerstrasse.js's.)
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register; places from swissNAMES3D. No street photograph shows any of them (Mapillary has none out here) and no
// web search could be made (the search helper is gone): every look is guessed after the valley's farms, barns, alp huts and
// chalets, as each house's note says.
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
    // The smaller of the two houses of before 1919 at Sertigerstrasse 37 in Sertig Dörfli (Mehrfamilienhaus in the
    // register) under a saddle roof (ridge 313.0; batch 4 of 11/1756/938, 47 m²). No photograph shows it (Mapillary has no
    // views here; no web search could be made this round, the search helper is gone): a whitewashed stone ground floor
    // under dark logs, green shutters and a carved balcony to the valley are guessed after the old houses of Sertig Dörfli
    // (whitewashed ground floors under dark logs, shutters, carved balconies, roofs of grey slabs).
    id: 'w328673800', name: 'the house at Sertigerstrasse 37',
    exclude: [{ x: 1653.8, z: 7653.4, r: 3 }],
    floor: 304.23, storey: 3.3, base: 303.18, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 307.53, colour: C.logs },
    parts: [
      { ring: [[1658.38, 7652.48], [1656.2, 7648.88], [1653.96, 7650.02], [1653.6, 7649.41], [1651.65, 7650.59], [1652.08, 7651.35], [1649.53, 7652.89], [1652.52, 7657.82], [1655.94, 7655.75], [1656.12, 7656.24], [1657.83, 7655.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1659.23, 312.49, 7651.96, 1658.39, 313.03, 7650.56, 1658.38, 312.49, 7652.48],
        [1658.39, 313.03, 7650.56, 1657.53, 313.03, 7651.08, 1658.38, 312.49, 7652.48],
        [1658.38, 312.49, 7652.48, 1657.53, 313.03, 7651.08, 1656.76, 312.49, 7653.45],
        [1657.53, 313.03, 7651.08, 1650.88, 313.03, 7655.11, 1656.76, 312.49, 7653.45],
        [1655.62, 311.48, 7657.72, 1658.34, 311.48, 7656.07, 1655.43, 311.65, 7657.23],
        [1658.34, 311.48, 7656.07, 1657.83, 311.81, 7655.21, 1655.43, 311.65, 7657.23],
        [1657.83, 311.81, 7655.21, 1656.76, 312.49, 7653.45, 1655.43, 311.65, 7657.23],
        [1656.76, 312.49, 7653.45, 1650.88, 313.03, 7655.11, 1655.43, 311.65, 7657.23],
        [1655.43, 311.65, 7657.23, 1650.88, 313.03, 7655.11, 1652.18, 311.65, 7659.19],
        [1652.18, 311.65, 7659.19, 1650.88, 313.03, 7655.11, 1650.02, 313.03, 7655.62],
        [1650.02, 313.03, 7655.62, 1650.88, 313.03, 7655.11, 1648.16, 311.75, 7652.55],
        [1648.16, 311.75, 7652.55, 1650.88, 313.03, 7655.11, 1650.73, 311.75, 7651],
        [1650.88, 313.03, 7655.11, 1657.53, 313.03, 7651.08, 1650.73, 311.75, 7651],
        [1653.93, 311.44, 7648.04, 1650.3, 311.44, 7650.24, 1654.34, 311.72, 7648.71],
        [1650.3, 311.44, 7650.24, 1650.73, 311.75, 7651, 1654.34, 311.72, 7648.71],
        [1650.73, 311.75, 7651, 1657.53, 313.03, 7651.08, 1654.34, 311.72, 7648.71],
        [1654.34, 311.72, 7648.71, 1657.53, 313.03, 7651.08, 1656.58, 311.79, 7647.57],
        [1657.53, 313.03, 7651.08, 1658.39, 313.03, 7650.56, 1656.58, 311.79, 7647.57]
      ]
    }],
    outline: [[1658.38, 7652.48], [1656.2, 7648.88], [1653.96, 7650.02], [1653.6, 7649.41], [1651.65, 7650.59], [1652.08, 7651.35], [1649.53, 7652.89], [1652.52, 7657.82], [1655.94, 7655.75], [1656.12, 7656.24], [1657.83, 7655.21]],
    balconies: [
      { on: [[1649.53, 7652.89], [1652.52, 7657.82]], s0: 0.5, s1: 5.25, floors: [307.53], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1649.53, 7652.89], [1652.52, 7657.82]], s: 2.88, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1654.99, 7651.56, 313.93]]
  },
  {
    // The bigger house of before 1919 at Sertigerstrasse 37 in Sertig Dörfli (Mehrfamilienhaus in the register, three
    // storeys) with its lower wing on the west (ridge 317.2; batches 0 of 11/1756/937, 1 of 11/1756/938, 156 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): a whitewashed stone ground floor under dark logs, brown shutters and carved balconies to the valley are
    // guessed after the old houses of Sertig Dörfli (whitewashed ground floors under dark logs, shutters, carved
    // balconies, roofs of grey slabs).
    id: 'w328673799', name: 'the house at Sertigerstrasse 37',
    exclude: [{ x: 1666.8, z: 7661.3, r: 3 }, { x: 1660.6, z: 7654.6, r: 3 }],
    floor: 304.73, storey: 3.2, base: 303.68, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 311.13, colour: C.logs },
    parts: [
      { ring: [[1659.27, 7659.27], [1664.91, 7668.73], [1667.17, 7667.38], [1667.72, 7668.42], [1674.38, 7664.45], [1668.14, 7653.98]], roof: 0 },
      { ring: [[1664.59, 7656.1], [1661.33, 7650.69], [1656.76, 7653.45], [1660.01, 7658.83]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1667.53, 315.48, 7669.12, 1671, 317.18, 7666.47, 1666.97, 315.5, 7668.08],
        [1671, 317.18, 7666.47, 1664.76, 317.18, 7656, 1666.97, 315.5, 7668.08],
        [1664.73, 314.48, 7669.42, 1666.97, 315.5, 7668.08, 1658.58, 314.48, 7659.1],
        [1666.97, 315.5, 7668.08, 1664.76, 317.18, 7656, 1658.58, 314.48, 7659.1],
        [1658.58, 314.48, 7659.1, 1664.76, 317.18, 7656, 1664.5, 317.18, 7655.57],
        [1664.5, 317.18, 7655.57, 1664.76, 317.18, 7656, 1668.31, 315.97, 7653.3],
        [1668.31, 315.97, 7653.3, 1664.76, 317.18, 7656, 1675.06, 315.97, 7664.63],
        [1664.76, 317.18, 7656, 1671, 317.18, 7666.47, 1675.06, 315.97, 7664.63],
        [1675.06, 315.97, 7664.63, 1671, 317.18, 7666.47, 1671.25, 317.18, 7666.9],
        [1671, 317.18, 7666.47, 1667.53, 315.48, 7669.12, 1671.25, 317.18, 7666.9]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1656.42, 314.11, 7653.37, 1659.08, 314.99, 7652.05, 1658.95, 314.99, 7651.84],
        [1658.95, 314.99, 7651.84, 1659.08, 314.99, 7652.05, 1661.41, 314.21, 7650.35],
        [1664.81, 314.21, 7655.97, 1661.41, 314.21, 7650.35, 1664.65, 314.26, 7656.07],
        [1661.41, 314.21, 7650.35, 1659.08, 314.99, 7652.05, 1664.59, 314.27, 7656.1],
        [1664.59, 314.27, 7656.1, 1659.08, 314.99, 7652.05, 1662.34, 314.99, 7657.44],
        [1662.34, 314.99, 7657.44, 1659.08, 314.99, 7652.05, 1660.01, 314.18, 7658.83],
        [1659.08, 314.99, 7652.05, 1656.42, 314.11, 7653.37, 1660.01, 314.18, 7658.83],
        [1660.01, 314.18, 7658.83, 1656.42, 314.11, 7653.37, 1659.8, 314.11, 7658.96],
        [1664.65, 314.26, 7656.07, 1661.41, 314.21, 7650.35, 1664.59, 314.27, 7656.1]
      ]
    }],
    outline: [[1659.27, 7659.27], [1664.91, 7668.73], [1667.17, 7667.38], [1667.72, 7668.42], [1674.38, 7664.45], [1668.14, 7653.98], [1664.59, 7656.1], [1661.33, 7650.69], [1656.76, 7653.45], [1660.01, 7658.83]],
    balconies: [
      { on: [[1659.27, 7659.27], [1664.91, 7668.73]], s0: 0.5, s1: 10.5, floors: [307.93, 311.13], depth: 1.1, rail: 'carved' },
      { on: [[1656.76, 7653.45], [1660.01, 7658.83]], s0: 0.5, s1: 5.75, floors: [307.93, 311.13], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1659.27, 7659.27], [1664.91, 7668.73]], s: 5.51, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1666.09, 7660, 318.08]]
  },
  {
    // The Restaurant Bergführer of before 1919 at Sertigerstrasse 39 in Sertig Dörfli (two storeys in the register): the
    // old inn and its two wings to the east, each under its own saddle roof (ridge 315.9; batches 2 of 11/1756/937, 8 and
    // 4 of 11/1757/937, 284 m²). No photograph shows it (Mapillary has no views here; no web search could be made this
    // round, the search helper is gone): a whitewashed stone ground floor under dark logs, green shutters, carved
    // balconies and the door to the lane are guessed after the old houses of Sertig Dörfli (whitewashed ground floors
    // under dark logs, shutters, carved balconies, roofs of grey slabs); the inn's sign stays js/shops.js's.
    id: 'w328673798', name: 'the Restaurant Bergführer',
    exclude: [{ x: 1661.2, z: 7682.1, r: 3 }, { x: 1675.4, z: 7684.5, r: 3 }, { x: 1670.7, z: 7676.1, r: 3 }],
    floor: 303.67, storey: 3.29, base: 302.62, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 306.96, colour: C.logs },
    parts: [
      { ring: [[1667.05, 7675.07], [1663.14, 7677.47], [1660.86, 7673.98], [1652.35, 7679.53], [1658.55, 7690.27], [1664.24, 7686.8], [1664.97, 7688], [1668.37, 7685.93], [1667.64, 7684.73], [1670.21, 7683.16], [1669.19, 7678.23]], roof: 0 },
      { ring: [[1669.52, 7682.26], [1675.75, 7691.69], [1681.29, 7688.03], [1674.3, 7677.44], [1672.11, 7678.77], [1669.41, 7679.27], [1669.99, 7682.12]], roof: 1 },
      { ring: [[1667.23, 7675.35], [1672.41, 7672.19], [1675.26, 7676.85], [1672.11, 7678.77]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1656.85, 313.88, 7686.78, 1668.36, 311.43, 7684.29, 1656.69, 314.1, 7686.46],
        [1656.69, 314.1, 7686.46, 1668.36, 311.43, 7684.29, 1669.23, 314.1, 7678.41],
        [1670.96, 311.84, 7681.82, 1669.23, 314.1, 7678.41, 1670.51, 311.91, 7681.96],
        [1669.23, 314.1, 7678.41, 1668.36, 311.43, 7684.29, 1670.51, 311.91, 7681.96],
        [1670.51, 311.91, 7681.96, 1668.36, 311.43, 7684.29, 1671.19, 311.18, 7682.99],
        [1671.19, 311.18, 7682.99, 1668.36, 311.43, 7684.29, 1671.33, 310.8, 7683.65],
        [1671.33, 310.8, 7683.65, 1668.36, 311.43, 7684.29, 1669.01, 310.8, 7685.07],
        [1669.01, 310.8, 7685.07, 1668.36, 311.43, 7684.29, 1668.16, 310.8, 7685.59],
        [1668.16, 310.8, 7685.59, 1668.36, 311.43, 7684.29, 1664.76, 310.8, 7687.66],
        [1668.36, 311.43, 7684.29, 1656.85, 313.88, 7686.78, 1664.76, 310.8, 7687.66],
        [1669.01, 310.8, 7685.07, 1668.16, 310.8, 7685.59, 1669.74, 310.15, 7686.26],
        [1669.74, 310.15, 7686.26, 1668.16, 310.8, 7685.59, 1664.64, 310.15, 7689.37],
        [1668.16, 310.8, 7685.59, 1664.76, 310.8, 7687.66, 1664.64, 310.15, 7689.37],
        [1664.64, 310.15, 7689.37, 1664.76, 310.8, 7687.66, 1663.91, 310.8, 7688.18],
        [1664.76, 310.8, 7687.66, 1656.85, 313.88, 7686.78, 1663.91, 310.8, 7688.18],
        [1663.91, 310.8, 7688.18, 1656.85, 313.88, 7686.78, 1658.13, 310.8, 7691.7],
        [1658.13, 310.8, 7691.7, 1656.85, 313.88, 7686.78, 1655.85, 314.1, 7687],
        [1656.85, 313.88, 7686.78, 1656.69, 314.1, 7686.46, 1655.85, 314.1, 7687],
        [1662.43, 312.41, 7676.36, 1653.95, 311.63, 7678.49, 1655.85, 314.1, 7687],
        [1655.85, 314.1, 7687, 1653.95, 311.63, 7678.49, 1650.98, 311.35, 7679.23],
        [1650.98, 311.35, 7679.23, 1653.95, 311.63, 7678.49, 1661.15, 311.35, 7672.6],
        [1653.95, 311.63, 7678.49, 1662.43, 312.41, 7676.36, 1661.15, 311.35, 7672.6],
        [1661.15, 311.35, 7672.6, 1662.43, 312.41, 7676.36, 1663.44, 312.5, 7676.11],
        [1662.43, 312.41, 7676.36, 1655.85, 314.1, 7687, 1663.44, 312.5, 7676.11],
        [1655.85, 314.1, 7687, 1656.69, 314.1, 7686.46, 1663.44, 312.5, 7676.11],
        [1656.69, 314.1, 7686.46, 1669.23, 314.1, 7678.41, 1663.44, 312.5, 7676.11],
        [1667.34, 312.5, 7673.72, 1663.44, 312.5, 7676.11, 1670.13, 314.1, 7677.83],
        [1663.44, 312.5, 7676.11, 1669.23, 314.1, 7678.41, 1670.13, 314.1, 7677.83],
        [1669.23, 314.1, 7678.41, 1670.96, 311.84, 7681.82, 1670.13, 314.1, 7677.83]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1669.52, 313.52, 7682.26, 1675.75, 313.52, 7691.69, 1669.99, 313.43, 7682.12],
        [1669.41, 313.25, 7679.27, 1669.71, 313.35, 7680.74, 1672.11, 312.82, 7678.77],
        [1669.71, 313.35, 7680.74, 1669.99, 313.43, 7682.12, 1672.11, 312.82, 7678.77],
        [1672.11, 312.82, 7678.77, 1669.99, 313.43, 7682.12, 1673.45, 312.56, 7677.96],
        [1674.3, 312.39, 7677.44, 1673.45, 312.56, 7677.96, 1681.29, 312.39, 7688.03],
        [1673.45, 312.56, 7677.96, 1669.99, 313.43, 7682.12, 1681.29, 312.39, 7688.03],
        [1669.99, 313.43, 7682.12, 1675.75, 313.52, 7691.69, 1681.29, 312.39, 7688.03]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1669.83, 314.26, 7681.33, 1670.02, 314.26, 7681.22, 1669.71, 314.51, 7680.74],
        [1674, 314.26, 7678.79, 1676.63, 314.26, 7677.19, 1673.78, 314.43, 7678.46],
        [1676.63, 314.26, 7677.19, 1673.87, 315.86, 7674.57, 1673.78, 314.43, 7678.46],
        [1673.78, 314.43, 7678.46, 1673.87, 315.86, 7674.57, 1672.11, 314.7, 7678.77],
        [1669.41, 315.12, 7679.27, 1672.11, 314.7, 7678.77, 1669.19, 315.56, 7678.23],
        [1669.19, 315.56, 7678.23, 1672.11, 314.7, 7678.77, 1668.81, 315.86, 7677.66],
        [1672.11, 314.7, 7678.77, 1673.87, 315.86, 7674.57, 1668.81, 315.86, 7677.66],
        [1668.81, 315.86, 7677.66, 1673.87, 315.86, 7674.57, 1667.23, 314.68, 7675.35],
        [1665.07, 314.55, 7676.28, 1667.05, 314.54, 7675.07, 1664.72, 314.26, 7675.71],
        [1664.72, 314.26, 7675.71, 1667.05, 314.54, 7675.07, 1672.75, 314.26, 7670.82],
        [1667.05, 314.54, 7675.07, 1667.23, 314.68, 7675.35, 1672.75, 314.26, 7670.82],
        [1667.23, 314.68, 7675.35, 1673.87, 315.86, 7674.57, 1672.75, 314.26, 7670.82],
        [1672.75, 314.26, 7670.82, 1673.87, 315.86, 7674.57, 1674.72, 315.86, 7674.05],
        [1673.87, 315.86, 7674.57, 1676.63, 314.26, 7677.19, 1674.72, 315.86, 7674.05]
      ]
    }],
    outline: [[1667.05, 7675.07], [1663.14, 7677.47], [1660.86, 7673.98], [1652.35, 7679.53], [1658.55, 7690.27], [1664.24, 7686.8], [1664.97, 7688], [1668.37, 7685.93], [1667.64, 7684.73], [1670.14, 7683.2], [1675.75, 7691.69], [1681.29, 7688.03], [1674.3, 7677.44], [1675.26, 7676.85], [1672.41, 7672.19], [1667.24, 7675.35]],
    balconies: [
      { on: [[1652.35, 7679.53], [1658.55, 7690.27]], s0: 0.5, s1: 11.75, floors: [306.96], depth: 1.1, rail: 'carved' },
      { on: [[1652.35, 7679.53], [1658.55, 7690.27]], s0: 3.75, s1: 10.25, floors: [310.25], depth: 1.1, rail: 'carved' },
      { on: [[1669.52, 7682.26], [1675.75, 7691.69]], s0: 1.25, s1: 10.75, floors: [306.96, 310.25], depth: 1.1, rail: 'carved' },
      { on: [[1667.23, 7675.35], [1672.11, 7678.77]], s0: 1.25, s1: 5.25, floors: [310.25], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1652.35, 7679.53], [1658.55, 7690.27]], s: 6.2, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1661.33, 7684.55, 315]]
  },
  {
    // A barn of before 1919 at Sertigerstrasse 24.1 in Sertig Dörfli (ridge 311.3; batch 6 of 11/1756/937, 101 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): dark boards over a rubble foot and a hay door are guessed after the barns of the Sertig valley (dark boards
    // over a rubble foot, a hay door).
    id: 'w328673787', name: 'the barn at Sertigerstrasse 24.1',
    exclude: [{ x: 1668.4, z: 7743.1, r: 3 }],
    floor: 301.06, storey: 2.65, base: 300.01, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 303.71, colour: C.barn },
    winUpTo: 303.71,
    parts: [
      { ring: [[1675.56, 7743.87], [1668.24, 7736.08], [1661.21, 7742.37], [1668.47, 7750.24]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1665.19, 311.25, 7737.46, 1665.87, 311.25, 7738.19, 1668.3, 310.24, 7734.68],
        [1665.87, 311.25, 7738.19, 1673.15, 311.25, 7746.03, 1668.3, 310.24, 7734.68],
        [1668.3, 310.24, 7734.68, 1673.15, 311.25, 7746.03, 1676.99, 310.22, 7743.93],
        [1676.99, 310.22, 7743.93, 1673.15, 311.25, 7746.03, 1673.83, 311.25, 7746.76],
        [1673.83, 311.25, 7746.76, 1673.15, 311.25, 7746.03, 1668.4, 309.05, 7751.64],
        [1673.15, 311.25, 7746.03, 1665.87, 311.25, 7738.19, 1668.4, 309.05, 7751.64],
        [1668.4, 309.05, 7751.64, 1665.87, 311.25, 7738.19, 1659.78, 309.06, 7742.3],
        [1665.87, 311.25, 7738.19, 1665.19, 311.25, 7737.46, 1659.78, 309.06, 7742.3],
        [1673.08, 311.22, 7746.1, 1675.56, 310.47, 7743.87, 1673.15, 311.25, 7746.03]
      ]
    }],
    outline: [[1675.56, 7743.87], [1668.24, 7736.08], [1661.21, 7742.37], [1668.47, 7750.24]],
    doors: [
      { on: [[1675.56, 7743.87], [1668.24, 7736.08]], s: 5.34, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1661.21, 7742.37], [1668.47, 7750.24]], s: 5.35, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of before 1919 at Sertigerstrasse 39.1 in Sertig Dörfli (ridge 310.0; batch 6 of 11/1757/937, 51 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): dark boards over a rubble foot and a hay door are guessed after the barns of the Sertig valley (dark boards
    // over a rubble foot, a hay door).
    id: 'w328673794', name: 'the barn at Sertigerstrasse 39.1',
    exclude: [{ x: 1670.1, z: 7705.3, r: 3 }],
    floor: 303.4, storey: 2.65, base: 302.35, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 306.05, colour: C.barn },
    winUpTo: 306.05,
    parts: [
      { ring: [[1668.3, 7710.09], [1674.76, 7707.08], [1671.76, 7700.63], [1665.3, 7703.65]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1673.82, 310.01, 7703.29, 1673.15, 310.01, 7703.61, 1675.76, 308.54, 7707.44],
        [1673.15, 310.01, 7703.61, 1666.69, 310.01, 7706.62, 1675.76, 308.54, 7707.44],
        [1675.76, 308.54, 7707.44, 1666.69, 310.01, 7706.62, 1667.94, 308.54, 7711.09],
        [1667.94, 308.54, 7711.09, 1666.69, 310.01, 7706.62, 1666.01, 310.01, 7706.94],
        [1666.01, 310.01, 7706.94, 1666.69, 310.01, 7706.62, 1664.3, 308.64, 7703.28],
        [1664.3, 308.64, 7703.28, 1666.69, 310.01, 7706.62, 1672.12, 308.65, 7699.64],
        [1666.69, 310.01, 7706.62, 1673.15, 310.01, 7703.61, 1672.12, 308.65, 7699.64],
        [1673.15, 310.01, 7703.61, 1673.82, 310.01, 7703.29, 1672.12, 308.65, 7699.64]
      ]
    }],
    outline: [[1668.3, 7710.09], [1674.76, 7707.08], [1671.76, 7700.63], [1665.3, 7703.65]],
    doors: [
      { on: [[1668.3, 7710.09], [1674.76, 7707.08]], s: 3.56, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1671.76, 7700.63], [1665.3, 7703.65]], s: 3.57, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1919–45 at Sertigerstrasse 41 in Sertig Dörfli (two storeys in the register) with a lower wing on each
    // end, the eastern one OpenStreetMap's small w1530555714 (ridge 312.9; batches 13 and 7 and 5 of 11/1757/937, 160 m²).
    // No photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): cream render under a storey of larch boards, green shutters and a timber balcony to the valley are guessed
    // after the old houses of Sertig Dörfli (whitewashed ground floors under dark logs, shutters, carved balconies, roofs
    // of grey slabs).
    id: 'w328673793', name: 'the house at Sertigerstrasse 41',
    exclude: [{ x: 1671.1, z: 7717.5, r: 3 }, { x: 1677.1, z: 7720.6, r: 3 }, { x: 1682.7, z: 7716.4, r: 3 }],
    floor: 302.91, storey: 2.83, base: 301.86, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1530555714'],
    timber: { from: 308.57, colour: C.larch },
    parts: [
      { ring: [[1670.29, 7721.15], [1674.79, 7717.82], [1671.85, 7713.86], [1667.35, 7717.2]], roof: 0 },
      { ring: [[1684.68, 7719.52], [1673.7, 7727.66], [1669.37, 7721.83], [1680.35, 7713.68]], roof: 1 },
      { ring: [[1682.58, 7721.08], [1683.18, 7721.88], [1687.71, 7718.52], [1682.19, 7711.08], [1677.66, 7714.44], [1678.25, 7715.24], [1680.35, 7713.68], [1684.68, 7719.52]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1670.29, 311.77, 7721.15, 1670.69, 311.77, 7720.86, 1667.35, 311.29, 7717.2],
        [1667.35, 311.29, 7717.2, 1670.69, 311.77, 7720.86, 1671.85, 311.29, 7713.86],
        [1670.69, 311.77, 7720.86, 1674.38, 311.78, 7718.11, 1671.85, 311.29, 7713.86],
        [1674.38, 311.78, 7718.11, 1674.79, 311.78, 7717.82, 1671.85, 311.29, 7713.86]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1683.26, 312.9, 7715.92, 1682.46, 312.9, 7716.52, 1686.08, 311.72, 7719.72],
        [1682.46, 312.9, 7716.52, 1671.48, 312.9, 7724.67, 1686.08, 311.72, 7719.72],
        [1686.08, 311.72, 7719.72, 1671.48, 312.9, 7724.67, 1673.5, 311.72, 7729.06],
        [1673.5, 311.72, 7729.06, 1671.48, 312.9, 7724.67, 1670.68, 312.9, 7725.26],
        [1670.68, 312.9, 7725.26, 1671.48, 312.9, 7724.67, 1667.98, 311.43, 7721.62],
        [1667.98, 311.43, 7721.62, 1671.48, 312.9, 7724.67, 1680.56, 311.43, 7712.29],
        [1671.48, 312.9, 7724.67, 1682.46, 312.9, 7716.52, 1680.56, 311.43, 7712.29],
        [1682.46, 312.9, 7716.52, 1683.26, 312.9, 7715.92, 1680.56, 311.43, 7712.29]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1682.58, 311.67, 7721.08, 1683.18, 311.67, 7721.88, 1684.68, 311.32, 7719.52],
        [1678.25, 311.67, 7715.24, 1680.35, 311.32, 7713.68, 1677.66, 311.67, 7714.44],
        [1677.66, 311.67, 7714.44, 1680.35, 311.32, 7713.68, 1682.19, 310.93, 7711.08],
        [1682.19, 310.93, 7711.08, 1680.35, 311.32, 7713.68, 1687.71, 310.93, 7718.52],
        [1680.35, 311.32, 7713.68, 1684.68, 311.32, 7719.52, 1687.71, 310.93, 7718.52],
        [1684.68, 311.32, 7719.52, 1683.18, 311.67, 7721.88, 1687.71, 310.93, 7718.52]
      ]
    }],
    outline: [[1678.25, 7715.24], [1674.78, 7717.81], [1671.85, 7713.86], [1667.35, 7717.2], [1670.29, 7721.15], [1669.37, 7721.83], [1673.7, 7727.66], [1682.58, 7721.08], [1683.18, 7721.88], [1687.71, 7718.52], [1682.19, 7711.08], [1677.66, 7714.44]],
    balconies: [
      { on: [[1667.35, 7717.2], [1670.29, 7721.15]], s0: 0.5, s1: 4.25, floors: [305.74, 308.57], depth: 1.3, rail: 'timber' },
      { on: [[1669.37, 7721.83], [1673.7, 7727.66]], s0: 0.5, s1: 6.75, floors: [305.74, 308.57], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1682.19, 7711.08], [1677.66, 7714.44]], s: 2.82, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1678.32, 7718.47, 313.8]]
  },
  {
    // A barn of before 1919 at Sertigerstrasse 24.2 in Sertig Dörfli with its lean-to on the south-east, OpenStreetMap's
    // small w1530555716 (ridge 310.9; batches 3 and 0 of 11/1757/937, 104 m²). No photograph shows it (Mapillary has no
    // views here; no web search could be made this round, the search helper is gone): dark boards over a rubble foot and a
    // hay door are guessed after the barns of the Sertig valley (dark boards over a rubble foot, a hay door).
    id: 'w328673788', name: 'the barn at Sertigerstrasse 24.2',
    exclude: [{ x: 1682.3, z: 7756.9, r: 3 }, { x: 1678.2, z: 7752.6, r: 3 }],
    floor: 301.34, storey: 2.65, base: 300.29, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1530555716'],
    timber: { from: 303.99, colour: C.barn },
    winUpTo: 303.99,
    parts: [
      { ring: [[1677.37, 7757.38], [1677.48, 7757.29], [1678.84, 7758.85], [1684.22, 7754.19], [1682.86, 7752.62], [1683.43, 7752.13], [1687.19, 7756.47], [1681.14, 7761.72]], roof: 0 },
      { ring: [[1678.84, 7758.85], [1672.14, 7751.12], [1677.52, 7746.46], [1684.22, 7754.19]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1677.48, 308.18, 7757.29, 1677.37, 308.18, 7757.38, 1678.84, 307.81, 7758.85],
        [1682.86, 308.18, 7752.62, 1684.22, 307.81, 7754.19, 1683.43, 308.18, 7752.13],
        [1683.43, 308.18, 7752.13, 1684.22, 307.81, 7754.19, 1687.19, 307.15, 7756.47],
        [1684.22, 307.81, 7754.19, 1681.56, 307.81, 7756.49, 1687.19, 307.15, 7756.47],
        [1687.19, 307.15, 7756.47, 1681.56, 307.81, 7756.49, 1681.14, 307.15, 7761.72],
        [1681.56, 307.81, 7756.49, 1679.3, 307.81, 7758.45, 1681.14, 307.15, 7761.72],
        [1679.3, 307.81, 7758.45, 1678.84, 307.81, 7758.85, 1681.14, 307.15, 7761.72],
        [1678.84, 307.81, 7758.85, 1677.37, 308.18, 7757.38, 1681.14, 307.15, 7761.72]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1674.48, 310.95, 7748.1, 1674.97, 310.95, 7748.67, 1677.59, 308.74, 7745.4],
        [1677.59, 308.74, 7745.4, 1674.97, 310.95, 7748.67, 1685.27, 308.74, 7754.26],
        [1674.97, 310.95, 7748.67, 1681.67, 310.95, 7756.4, 1685.27, 308.74, 7754.26],
        [1685.27, 308.74, 7754.26, 1681.67, 310.95, 7756.4, 1682.16, 310.95, 7756.96],
        [1682.16, 310.95, 7756.96, 1681.67, 310.95, 7756.4, 1678.76, 308.73, 7759.91],
        [1681.67, 310.95, 7756.4, 1674.97, 310.95, 7748.67, 1678.76, 308.73, 7759.91],
        [1678.76, 308.73, 7759.91, 1674.97, 310.95, 7748.67, 1671.08, 308.73, 7751.05],
        [1674.97, 310.95, 7748.67, 1674.48, 310.95, 7748.1, 1671.08, 308.73, 7751.05]
      ]
    }],
    outline: [[1682.86, 7752.62], [1677.52, 7746.46], [1672.14, 7751.12], [1677.48, 7757.29], [1677.37, 7757.38], [1681.14, 7761.72], [1687.19, 7756.47], [1683.43, 7752.13]],
    doors: [
      { on: [[1687.19, 7756.47], [1683.43, 7752.13]], s: 2.87, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1672.14, 7751.12], [1678.84, 7758.85]], s: 5.11, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small house of before 1919 at Sertigerstrasse 35 on the Egga above Sertig Dörfli (two storeys in the register,
    // about 1905 m) (ridge 355.0; batch 0 of 11/1757/941, 65 m²). No photograph shows it (Mapillary has no views here; no
    // web search could be made this round, the search helper is gone): a whitewashed stone ground floor under dark logs
    // and brown shutters are guessed after the old houses of Sertig Dörfli (whitewashed ground floors under dark logs,
    // shutters, carved balconies, roofs of grey slabs).
    id: 'w328493031', name: 'the house at Sertigerstrasse 35',
    exclude: [{ x: 1679.7, z: 7284.6, r: 3 }],
    floor: 347.09, storey: 3.3, base: 346.04, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 350.39, colour: C.logs },
    parts: [
      { ring: [[1678.04, 7290.51], [1685.6, 7283.12], [1681.32, 7278.74], [1673.76, 7286.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1675.18, 354.99, 7288.66, 1675.72, 354.99, 7288.14, 1672.7, 353.85, 7286.12],
        [1675.72, 354.99, 7288.14, 1683.29, 354.99, 7280.75, 1672.7, 353.85, 7286.12],
        [1672.7, 353.85, 7286.12, 1683.29, 354.99, 7280.75, 1681.33, 353.85, 7277.68],
        [1681.33, 353.85, 7277.68, 1683.29, 354.99, 7280.75, 1683.82, 354.99, 7280.23],
        [1683.82, 354.99, 7280.23, 1683.29, 354.99, 7280.75, 1686.66, 353.88, 7283.13],
        [1686.66, 353.88, 7283.13, 1683.29, 354.99, 7280.75, 1678.02, 353.88, 7291.57],
        [1683.29, 354.99, 7280.75, 1675.72, 354.99, 7288.14, 1678.02, 353.88, 7291.57],
        [1675.72, 354.99, 7288.14, 1675.18, 354.99, 7288.66, 1678.02, 353.88, 7291.57]
      ]
    }],
    outline: [[1678.04, 7290.51], [1685.6, 7283.12], [1681.32, 7278.74], [1673.76, 7286.13]],
    doors: [
      { on: [[1673.76, 7286.13], [1678.04, 7290.51]], s: 3.06, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1678.83, 7286.35, 355.89]]
  },
  {
    // The alp building of before 1919 at Sertigerstrasse 43a in Sertig Dörfli (Alp in the register) and the hut at
    // Sertigerstrasse 43 against its north-east side (Alphütte, OpenStreetMap's w328673791), which the survey has as one
    // volume under one roof (ridge 312.1; batch 14 of 11/1757/937, 121 m²). No photograph shows it (Mapillary has no views
    // here; no web search could be made this round, the search helper is gone): grey weathered boards over a rubble foot,
    // a row of small windows and a stable door are guessed after the alp huts and stables round Davos (grey weathered logs
    // and boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w1530555715', name: 'the alp building at Sertigerstrasse 43a',
    exclude: [{ x: 1697, z: 7729.8, r: 3 }],
    floor: 303.01, storey: 3.13, base: 301.96, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w328673791'],
    timber: { from: 306.14, colour: C.greyLogs },
    winUpTo: 306.14,
    parts: [
      { ring: [[1705.02, 7729.92], [1697.52, 7722.3], [1693.9, 7726.02], [1692.68, 7725.15], [1688.97, 7728.8], [1697.36, 7737.46]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1701.14, 312.06, 7725.98, 1693.51, 312.06, 7733.49, 1706.43, 309.31, 7729.93],
        [1706.43, 309.31, 7729.93, 1693.51, 312.06, 7733.49, 1697.34, 309.31, 7738.88],
        [1697.34, 309.31, 7738.88, 1693.51, 312.06, 7733.49, 1692.8, 312.06, 7734.2],
        [1692.8, 312.06, 7734.2, 1693.51, 312.06, 7733.49, 1687.56, 309.26, 7728.78],
        [1692.58, 309.26, 7723.84, 1687.56, 309.26, 7728.78, 1693.78, 309.8, 7724.7],
        [1687.56, 309.26, 7728.78, 1693.51, 312.06, 7733.49, 1693.78, 309.8, 7724.7],
        [1693.51, 312.06, 7733.49, 1701.14, 312.06, 7725.98, 1693.78, 309.8, 7724.7],
        [1693.78, 309.8, 7724.7, 1701.14, 312.06, 7725.98, 1697.51, 309.76, 7720.87],
        [1697.51, 309.76, 7720.87, 1701.14, 312.06, 7725.98, 1701.86, 312.06, 7725.28],
        [1701.14, 312.06, 7725.98, 1706.43, 309.31, 7729.93, 1701.86, 312.06, 7725.28]
      ]
    }],
    outline: [[1705.02, 7729.92], [1697.52, 7722.3], [1693.9, 7726.02], [1692.68, 7725.15], [1688.97, 7728.8], [1697.36, 7737.46]],
    doors: [
      { on: [[1705.02, 7729.92], [1697.52, 7722.3]], s: 5.35, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // An alp hut of before 1919 at Sertigerstrasse 45 in Sertig Dörfli (Alphütte in the register, two storeys) with a
    // lower wing on the east (ridge 311.4; batches 12 and 11 of 11/1757/937, 114 m²). No photograph shows it (Mapillary
    // has no views here; no web search could be made this round, the search helper is gone): grey weathered logs over a
    // whitewashed rubble ground floor, two rows of small windows with brown shutters are guessed after the alp huts and
    // stables round Davos (grey weathered logs and boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w328673789', name: 'the alp hut at Sertigerstrasse 45',
    exclude: [{ x: 1695.7, z: 7750.2, r: 3 }, { x: 1701.4, z: 7751.6, r: 3 }],
    floor: 301.55, storey: 2.65, base: 300.5, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 304.2, colour: C.greyLogs },
    winUpTo: 306.85,
    parts: [
      { ring: [[1694.14, 7756.86], [1688.93, 7751.07], [1691.07, 7749.17], [1690.11, 7747.87], [1691.89, 7746.33], [1692.87, 7747.43], [1697.13, 7743.7], [1702.35, 7749.59]], roof: 0 },
      { ring: [[1697.7, 7753.71], [1699.51, 7755.56], [1704.53, 7750.65], [1703.45, 7750.07], [1701.37, 7747.73], [1701.01, 7748.08]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1699.54, 311.42, 7746.42, 1691.31, 311.42, 7753.72, 1694.06, 309.06, 7758.27],
        [1694.06, 309.06, 7758.27, 1691.31, 311.42, 7753.72, 1690.56, 311.42, 7754.38],
        [1690.56, 311.42, 7754.38, 1691.31, 311.42, 7753.72, 1687.51, 309.47, 7751],
        [1687.51, 309.47, 7751, 1691.31, 311.42, 7753.72, 1689.72, 309.47, 7749.03],
        [1691.98, 308.79, 7744.92, 1688.75, 308.77, 7747.72, 1692.96, 309.42, 7746.03],
        [1688.75, 308.77, 7747.72, 1689.72, 309.47, 7749.03, 1692.96, 309.42, 7746.03],
        [1689.72, 309.47, 7749.03, 1691.31, 311.42, 7753.72, 1692.96, 309.42, 7746.03],
        [1691.31, 311.42, 7753.72, 1699.54, 311.42, 7746.42, 1692.96, 309.42, 7746.03],
        [1692.96, 309.42, 7746.03, 1699.54, 311.42, 7746.42, 1697.22, 309.44, 7742.29],
        [1697.22, 309.44, 7742.29, 1699.54, 311.42, 7746.42, 1700.29, 311.42, 7745.76],
        [1700.29, 311.42, 7745.76, 1699.54, 311.42, 7746.42, 1703.76, 309.06, 7749.68],
        [1699.54, 311.42, 7746.42, 1694.06, 309.06, 7758.27, 1703.76, 309.06, 7749.68]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1697.33, 308.18, 7754.04, 1699.5, 307.15, 7756.26, 1697.7, 308.18, 7753.71],
        [1697.7, 308.18, 7753.71, 1699.5, 307.15, 7756.26, 1702.35, 308.07, 7749.59],
        [1699.5, 307.15, 7756.26, 1705.37, 307.15, 7750.53, 1702.35, 308.07, 7749.59],
        [1705.37, 307.15, 7750.53, 1703.76, 307.73, 7749.68, 1702.35, 308.07, 7749.59],
        [1703.76, 307.73, 7749.68, 1701.39, 308.92, 7747, 1702.35, 308.07, 7749.59],
        [1702.35, 308.07, 7749.59, 1701.39, 308.92, 7747, 1701.01, 308.75, 7748.08],
        [1701.39, 308.92, 7747, 1700.68, 308.92, 7747.7, 1701.01, 308.75, 7748.08]
      ]
    }],
    outline: [[1701.01, 7748.08], [1697.13, 7743.7], [1692.87, 7747.43], [1691.89, 7746.33], [1690.11, 7747.87], [1691.07, 7749.17], [1688.93, 7751.07], [1694.14, 7756.86], [1697.7, 7753.71], [1699.51, 7755.56], [1704.53, 7750.65], [1703.45, 7750.07], [1701.37, 7747.73]],
    doors: [
      { on: [[1688.93, 7751.07], [1694.14, 7756.86]], s: 3.89, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1694.56, 7752.04, 312.32]]
  },
  {
    // A small barn of before 1919 at Sertigerstrasse 39.2 in Sertig Dörfli (ridge 311.3; batch 2 of 11/1757/937, 27 m²).
    // No photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): dark boards over a rubble foot and a hay door are guessed after the barns of the Sertig valley (dark boards
    // over a rubble foot, a hay door).
    id: 'w328673795', name: 'the barn at Sertigerstrasse 39.2',
    exclude: [{ x: 1699.6, z: 7710.6, r: 3 }],
    floor: 304.98, storey: 3.3, base: 303.93, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 308.28, colour: C.barn },
    winUpTo: 308.28,
    parts: [
      { ring: [[1700.24, 7714.21], [1703.22, 7709.92], [1699, 7706.99], [1696.02, 7711.28]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1701.62, 311.3, 7708.8, 1698.64, 311.3, 7713.09, 1700.42, 309.34, 7715.25],
        [1700.42, 309.34, 7715.25, 1698.64, 311.3, 7713.09, 1698.21, 311.3, 7713.71],
        [1698.21, 311.3, 7713.71, 1698.64, 311.3, 7713.09, 1694.98, 309.29, 7711.47],
        [1694.98, 309.29, 7711.47, 1698.64, 311.3, 7713.09, 1698.81, 309.29, 7705.94],
        [1698.64, 311.3, 7713.09, 1701.62, 311.3, 7708.8, 1698.81, 309.29, 7705.94],
        [1698.81, 309.29, 7705.94, 1701.62, 311.3, 7708.8, 1702.04, 311.3, 7708.19],
        [1702.04, 311.3, 7708.19, 1701.62, 311.3, 7708.8, 1704.26, 309.34, 7709.73],
        [1701.62, 311.3, 7708.8, 1700.42, 309.34, 7715.25, 1704.26, 309.34, 7709.73]
      ]
    }],
    outline: [[1700.24, 7714.21], [1703.22, 7709.92], [1699, 7706.99], [1696.02, 7711.28]],
    doors: [
      { on: [[1696.02, 7711.28], [1700.24, 7714.21]], s: 2.57, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An old farmhouse of before 1919 at Sertigerstrasse 32 in Sand, a holiday house today (Ferienhaus in the register,
    // three storeys), of two volumes under their own saddle roofs (ridge 310.7; batches 18 and 8 of 11/1757/932, 186 m²).
    // No photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): a whitewashed stone ground floor under dark logs, green shutters and carved balconies to the valley are
    // guessed after the farms of Sand at the valley's head (whitewashed ground floors under dark logs, shutters, roofs of
    // grey slabs).
    id: 'w328507075', name: 'the holiday house at Sertigerstrasse 32',
    exclude: [{ x: 1699.6, z: 8270.7, r: 3 }, { x: 1705.4, z: 8270, r: 3 }],
    floor: 301.35, storey: 3.3, base: 300.3, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 304.65, colour: C.logs },
    parts: [
      { ring: [[1704.07, 8275.18], [1696.19, 8276.04], [1695.13, 8266.2], [1703, 8265.35]], roof: 0 },
      { ring: [[1711.33, 8274.4], [1710.27, 8264.56], [1699.42, 8265.74], [1700.48, 8275.57]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1695.14, 307.95, 8266.28, 1696.18, 307.95, 8275.92, 1699.7, 309.72, 8270.51],
        [1699.7, 309.72, 8270.51, 1696.18, 307.95, 8275.92, 1699.97, 309.61, 8270.78],
        [1699.97, 309.61, 8270.78, 1696.18, 307.95, 8275.92, 1700.48, 307.91, 8275.57],
        [1704.57, 307.73, 8275.13, 1704.18, 307.91, 8275.17, 1704.62, 307.73, 8275.63],
        [1704.18, 307.91, 8275.17, 1704.07, 307.91, 8275.19, 1704.62, 307.73, 8275.63],
        [1704.07, 307.91, 8275.19, 1700.48, 307.91, 8275.57, 1704.62, 307.73, 8275.63],
        [1704.62, 307.73, 8275.63, 1700.48, 307.91, 8275.57, 1695.75, 307.73, 8276.59],
        [1700.48, 307.91, 8275.57, 1696.18, 307.95, 8275.92, 1695.75, 307.73, 8276.59],
        [1695.75, 307.73, 8276.59, 1696.18, 307.95, 8275.92, 1694.58, 307.73, 8265.76],
        [1696.18, 307.95, 8275.92, 1695.14, 307.95, 8266.28, 1694.58, 307.73, 8265.76],
        [1703.5, 307.73, 8265.3, 1703.45, 307.73, 8264.8, 1703.09, 307.92, 8265.34],
        [1703.09, 307.92, 8265.34, 1703.45, 307.73, 8264.8, 1703, 307.92, 8265.35],
        [1703, 307.92, 8265.35, 1703.45, 307.73, 8264.8, 1699.42, 307.92, 8265.74],
        [1703.45, 307.73, 8264.8, 1694.58, 307.73, 8265.76, 1699.42, 307.92, 8265.74],
        [1694.58, 307.73, 8265.76, 1695.14, 307.95, 8266.28, 1699.42, 307.92, 8265.74],
        [1699.42, 307.92, 8265.74, 1695.14, 307.95, 8266.28, 1699.9, 309.61, 8270.19],
        [1695.14, 307.95, 8266.28, 1699.7, 309.72, 8270.51, 1699.9, 309.61, 8270.19],
        [1699.7, 309.72, 8270.51, 1699.97, 309.61, 8270.78, 1699.9, 309.61, 8270.19]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1711.29, 310.66, 8269.32, 1710.79, 310.66, 8269.38, 1711.89, 308.6, 8274.84],
        [1710.79, 310.66, 8269.38, 1699.94, 310.66, 8270.55, 1711.89, 308.6, 8274.84],
        [1711.89, 308.6, 8274.84, 1699.94, 310.66, 8270.55, 1700.04, 308.6, 8276.12],
        [1700.04, 308.6, 8276.12, 1699.94, 310.66, 8270.55, 1699.44, 310.66, 8270.6],
        [1699.44, 310.66, 8270.6, 1699.94, 310.66, 8270.55, 1698.87, 308.6, 8265.29],
        [1698.87, 308.6, 8265.29, 1699.94, 310.66, 8270.55, 1710.71, 308.6, 8264.01],
        [1699.94, 310.66, 8270.55, 1710.79, 310.66, 8269.38, 1710.71, 308.6, 8264.01],
        [1710.79, 310.66, 8269.38, 1711.29, 310.66, 8269.32, 1710.71, 308.6, 8264.01]
      ]
    }],
    outline: [[1711.33, 8274.4], [1710.27, 8264.56], [1695.13, 8266.2], [1696.19, 8276.04]],
    balconies: [
      { on: [[1711.33, 8274.4], [1710.27, 8264.56]], s0: 0.5, s1: 9.25, floors: [304.65], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1703, 8265.35], [1695.13, 8266.2]], s: 3.96, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1699.7, 8270.51, 310.62]]
  },
  {
    // The long alp building of before 1919 at Sertigerstrasse 43 at the upper end of Sertig Dörfli (Alphütte in the
    // register, one storey) with a lean-to on its east (ridge 314.7; batches 10 and 9 of 11/1757/937, 210 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): a whitewashed rubble ground floor with a row of small windows with brown shutters under grey weathered boards
    // and a stable door are guessed after the alp huts and stables round Davos (grey weathered logs and boards on rubble
    // feet, small windows, roofs of grey slabs).
    id: 'w328673796', name: 'the alp stable at Sertigerstrasse 43',
    exclude: [{ x: 1717, z: 7724.5, r: 3 }, { x: 1711.3, z: 7720.1, r: 3 }],
    floor: 304.73, storey: 2.65, base: 303.68, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1.6, plinth: 0.35,
    timber: { from: 307.38, colour: C.greyLogs },
    winUpTo: 307.38,
    parts: [
      { ring: [[1720.7, 7720.2], [1722.36, 7721.36], [1715.77, 7730.76], [1715.15, 7730.32]], roof: 0 },
      { ring: [[1715.15, 7730.32], [1704.63, 7722.96], [1706.73, 7719.97], [1701.62, 7716.39], [1706.27, 7709.75], [1720.87, 7719.97]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1715.83, 313.98, 7727.31, 1717.58, 314.03, 7728.18, 1715.83, 313.99, 7727.3],
        [1711.16, 313.51, 7727.53, 1710.87, 313.42, 7727.94, 1715.15, 313.51, 7730.33],
        [1710.87, 313.42, 7727.94, 1715.47, 313.42, 7731.16, 1715.15, 313.51, 7730.33],
        [1715.47, 313.42, 7731.16, 1715.9, 313.42, 7731.46, 1715.15, 313.51, 7730.33],
        [1715.15, 313.51, 7730.33, 1717.58, 314.03, 7728.18, 1715.83, 313.98, 7727.31],
        [1715.83, 313.99, 7727.3, 1717.58, 314.03, 7728.18, 1715.93, 314.03, 7727.02],
        [1715.93, 314.03, 7727.02, 1717.58, 314.03, 7728.18, 1720.7, 312.43, 7720.2],
        [1717.9, 312.38, 7717.89, 1720.87, 312.38, 7719.97, 1718.03, 312.34, 7717.72],
        [1718.03, 312.34, 7717.72, 1720.87, 312.38, 7719.97, 1723.05, 312.34, 7721.24],
        [1720.87, 312.38, 7719.97, 1720.7, 312.43, 7720.2, 1723.05, 312.34, 7721.24],
        [1720.7, 312.43, 7720.2, 1717.58, 314.03, 7728.18, 1723.05, 312.34, 7721.24],
        [1723.05, 312.34, 7721.24, 1717.58, 314.03, 7728.18, 1717.99, 314.03, 7728.47],
        [1717.58, 314.03, 7728.18, 1715.15, 313.51, 7730.33, 1717.99, 314.03, 7728.47],
        [1715.15, 313.51, 7730.33, 1715.9, 313.42, 7731.46, 1717.99, 314.03, 7728.47]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1703.94, 313.42, 7723.09, 1706.44, 314.67, 7720.38, 1706.03, 314.67, 7720.09],
        [1700.92, 314.67, 7716.52, 1706.03, 314.67, 7720.09, 1706.15, 312.68, 7709.05],
        [1706.03, 314.67, 7720.09, 1706.44, 314.67, 7720.38, 1706.15, 312.68, 7709.05],
        [1706.15, 312.68, 7709.05, 1706.44, 314.67, 7720.38, 1721.56, 312.68, 7719.85],
        [1706.44, 314.67, 7720.38, 1715.93, 314.67, 7727.02, 1721.56, 312.68, 7719.85],
        [1721.56, 312.68, 7719.85, 1715.93, 314.67, 7727.02, 1716.34, 314.67, 7727.31],
        [1716.34, 314.67, 7727.31, 1715.93, 314.67, 7727.02, 1715.47, 313.42, 7731.16],
        [1715.47, 313.42, 7731.16, 1715.93, 314.67, 7727.02, 1710.87, 313.42, 7727.94],
        [1715.93, 314.67, 7727.02, 1706.44, 314.67, 7720.38, 1710.87, 313.42, 7727.94],
        [1706.44, 314.67, 7720.38, 1703.94, 313.42, 7723.09, 1710.87, 313.42, 7727.94]
      ]
    }],
    steps: [
      [1715.87, 314.02, 7727.1, 1715.92, 314.03, 7727.03, 1715.87, 314.64, 7727.1],
      [1715.87, 314.64, 7727.1, 1715.92, 314.03, 7727.03, 1715.93, 314.68, 7727.02],
      [1715.93, 314.03, 7727.02, 1720.7, 312.43, 7720.2, 1715.93, 314.68, 7727.02],
      [1715.93, 314.68, 7727.02, 1720.7, 312.43, 7720.2, 1720.87, 312.79, 7719.97],
      [1715.15, 313.51, 7730.33, 1715.83, 313.98, 7727.31, 1715.15, 313.59, 7730.33],
      [1715.15, 313.59, 7730.33, 1715.83, 313.98, 7727.31, 1715.83, 314.58, 7727.31],
      [1715.83, 313.99, 7727.3, 1715.87, 314.02, 7727.1, 1715.83, 314.58, 7727.31],
      [1715.87, 314.02, 7727.1, 1715.87, 314.64, 7727.1, 1715.83, 314.58, 7727.31]
    ],
    outline: [[1720.87, 7719.97], [1706.27, 7709.75], [1701.62, 7716.39], [1706.73, 7719.97], [1704.63, 7722.96], [1715.77, 7730.76], [1722.36, 7721.36], [1720.73, 7720.22]],
    doors: [
      { on: [[1701.62, 7716.39], [1706.73, 7719.97]], s: 3.12, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The barn of before 1919 at Sertigerstrasse 30.1 in Sand with its lower stable on the north-west and the lean-to on
    // its east, which OpenStreetMap does not have (ridge 311.5; batches 5 and 4 and 3 of 11/1757/932, 184 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): dark boards over a rubble foot and a hay door are guessed after the barns of the Sertig valley (dark boards
    // over a rubble foot, a hay door).
    id: 'w328507076', name: 'the barn at Sertigerstrasse 30.1',
    exclude: [{ x: 1709, z: 8246.9, r: 3 }, { x: 1706.3, z: 8254.2, r: 3 }, { x: 1714.2, z: 8246.7, r: 3 }],
    floor: 301.19, storey: 2.78, base: 300.14, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 303.97, colour: C.barn },
    winUpTo: 303.97,
    parts: [
      { ring: [[1704.17, 8241.85], [1711.54, 8240.4], [1713.82, 8252], [1706.45, 8253.45]], roof: 0 },
      { ring: [[1705.79, 8250.08], [1700.36, 8251.15], [1701.79, 8258.41], [1712.07, 8256.39], [1711.3, 8252.5]], roof: 1 },
      { ring: [[1711.9, 8242.27], [1713.78, 8251.79], [1716.47, 8251.26], [1714.6, 8241.74]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1702.99, 309.5, 8241.06, 1707.68, 311.49, 8241.16, 1707.49, 311.49, 8240.18],
        [1707.49, 311.49, 8240.18, 1707.68, 311.49, 8241.16, 1712.32, 309.5, 8239.22],
        [1712.32, 309.5, 8239.22, 1707.68, 311.49, 8241.16, 1714.99, 309.5, 8252.79],
        [1707.68, 311.49, 8241.16, 1709.97, 311.49, 8252.76, 1714.99, 309.5, 8252.79],
        [1714.99, 309.5, 8252.79, 1709.97, 311.49, 8252.76, 1710.16, 311.49, 8253.74],
        [1710.16, 311.49, 8253.74, 1709.97, 311.49, 8252.76, 1705.66, 309.5, 8254.63],
        [1705.66, 309.5, 8254.63, 1709.97, 311.49, 8252.76, 1704.8, 309.5, 8250.28],
        [1704.8, 309.5, 8250.28, 1709.97, 311.49, 8252.76, 1704.71, 309.5, 8249.79],
        [1709.97, 311.49, 8252.76, 1707.68, 311.49, 8241.16, 1704.71, 309.5, 8249.79],
        [1707.68, 311.49, 8241.16, 1702.99, 309.5, 8241.06, 1704.71, 309.5, 8249.79]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1705.69, 309.37, 8249.6, 1704.71, 309.65, 8249.79, 1705.79, 309.37, 8250.08],
        [1704.71, 309.65, 8249.79, 1704.8, 309.65, 8250.28, 1705.79, 309.37, 8250.08],
        [1705.79, 309.37, 8250.08, 1704.8, 309.65, 8250.28, 1706.45, 309.36, 8253.45],
        [1704.8, 309.65, 8250.28, 1705.66, 309.65, 8254.63, 1706.45, 309.36, 8253.45],
        [1705.66, 309.65, 8254.63, 1706.24, 309.65, 8257.55, 1706.45, 309.36, 8253.45],
        [1711.79, 307.81, 8252.4, 1711.3, 307.95, 8252.5, 1712.66, 307.81, 8256.79],
        [1711.3, 307.95, 8252.5, 1706.45, 309.36, 8253.45, 1712.66, 307.81, 8256.79],
        [1706.45, 309.36, 8253.45, 1706.24, 309.65, 8257.55, 1712.66, 307.81, 8256.79],
        [1712.66, 307.81, 8256.79, 1706.24, 309.65, 8257.55, 1706.33, 309.65, 8258.03],
        [1706.33, 309.65, 8258.03, 1706.24, 309.65, 8257.55, 1701.39, 307.81, 8259],
        [1706.24, 309.65, 8257.55, 1705.66, 309.65, 8254.63, 1701.39, 307.81, 8259],
        [1701.39, 307.81, 8259, 1705.66, 309.65, 8254.63, 1699.77, 307.81, 8250.76],
        [1705.66, 309.65, 8254.63, 1704.8, 309.65, 8250.28, 1699.77, 307.81, 8250.76],
        [1704.8, 309.65, 8250.28, 1704.71, 309.65, 8249.79, 1699.77, 307.81, 8250.76]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1711.9, 307.45, 8242.27, 1712, 307.45, 8242.76, 1714.6, 307.17, 8241.74],
        [1712, 307.45, 8242.76, 1713.68, 307.45, 8251.3, 1714.6, 307.17, 8241.74],
        [1714.6, 307.17, 8241.74, 1713.68, 307.45, 8251.3, 1716.47, 307.17, 8251.26],
        [1713.68, 307.45, 8251.3, 1713.72, 307.45, 8251.49, 1716.47, 307.17, 8251.26],
        [1713.72, 307.45, 8251.49, 1713.78, 307.45, 8251.79, 1716.47, 307.17, 8251.26]
      ]
    }],
    outline: [[1711.3, 8252.5], [1713.82, 8252], [1713.78, 8251.79], [1716.47, 8251.26], [1714.6, 8241.74], [1711.91, 8242.27], [1711.54, 8240.4], [1704.17, 8241.85], [1705.79, 8250.08], [1700.36, 8251.15], [1701.79, 8258.41], [1712.07, 8256.39]],
    doors: [
      { on: [[1704.17, 8241.85], [1706.45, 8253.45]], s: 5.91, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The big barn of before 1919 at Sertigerstrasse 32.1 in Sand with its lean-to on the east and the low shed on its
    // south-east, which OpenStreetMap does not have (ridge 311.1; batches 12 and 2 and 0 of 11/1757/932, 252 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): dark boards over a rubble foot and a hay door are guessed after the barns of the Sertig valley (dark boards
    // over a rubble foot, a hay door).
    id: 'w328507078', name: 'the barn at Sertigerstrasse 32.1',
    exclude: [{ x: 1727.9, z: 8278.5, r: 3 }, { x: 1725, z: 8270.6, r: 3 }, { x: 1731.4, z: 8270.2, r: 3 }],
    floor: 300.49, storey: 2.65, base: 299.44, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 303.14, colour: C.barn },
    winUpTo: 303.14,
    parts: [
      { ring: [[1722.72, 8277.29], [1723.08, 8281.05], [1733.12, 8280.08], [1732.73, 8276.04], [1727.66, 8276.93], [1727.57, 8276.44]], roof: 0 },
      { ring: [[1719.82, 8277.8], [1717.62, 8265.23], [1730.12, 8263.51], [1732.25, 8275.62]], roof: 1 },
      { ring: [[1727.08, 8276.52], [1727.25, 8277.51], [1733.41, 8276.43], [1736.08, 8275.8], [1733.86, 8263], [1730.15, 8263.65], [1732.25, 8275.61]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1722.72, 306.45, 8277.29, 1723.08, 306.45, 8281.05, 1722.96, 306.43, 8277.25],
        [1727.57, 305.99, 8276.44, 1722.96, 306.43, 8277.25, 1727.66, 305.98, 8276.93],
        [1722.96, 306.43, 8277.25, 1723.08, 306.45, 8281.05, 1727.66, 305.98, 8276.93],
        [1723.08, 306.45, 8281.05, 1733.12, 305.49, 8280.08, 1727.66, 305.98, 8276.93],
        [1727.66, 305.98, 8276.93, 1733.12, 305.49, 8280.08, 1732.48, 305.52, 8276.08],
        [1732.48, 305.52, 8276.08, 1733.12, 305.49, 8280.08, 1732.73, 305.49, 8276.04]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1726.2, 311.06, 8277.69, 1726.03, 311.06, 8276.71, 1719.01, 307.66, 8278.95],
        [1726.03, 311.06, 8276.71, 1723.86, 311.06, 8264.37, 1719.01, 307.66, 8278.95],
        [1719.01, 307.66, 8278.95, 1723.86, 311.06, 8264.37, 1716.45, 307.67, 8264.39],
        [1716.45, 307.67, 8264.39, 1723.86, 311.06, 8264.37, 1723.69, 311.06, 8263.39],
        [1723.69, 311.06, 8263.39, 1723.86, 311.06, 8264.37, 1730.94, 308.03, 8262.39],
        [1723.86, 311.06, 8264.37, 1726.03, 311.06, 8276.71, 1730.94, 308.03, 8262.39],
        [1730.94, 308.03, 8262.39, 1726.03, 311.06, 8276.71, 1733.41, 308.03, 8276.43],
        [1726.03, 311.06, 8276.71, 1726.2, 311.06, 8277.69, 1733.41, 308.03, 8276.43]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1727.08, 308.03, 8276.52, 1727.25, 308.03, 8277.51, 1727.57, 307.93, 8276.44],
        [1727.57, 307.93, 8276.44, 1727.25, 308.03, 8277.51, 1732.25, 307, 8275.61],
        [1727.25, 308.03, 8277.51, 1733.41, 306.8, 8276.43, 1732.25, 307, 8275.61],
        [1730.15, 307.01, 8263.65, 1730.23, 307.01, 8264.14, 1733.86, 306.27, 8263],
        [1730.23, 307.01, 8264.14, 1732.25, 307, 8275.61, 1733.86, 306.27, 8263],
        [1733.86, 306.27, 8263, 1732.25, 307, 8275.61, 1736.08, 306.27, 8275.8],
        [1732.25, 307, 8275.61, 1733.41, 306.8, 8276.43, 1736.08, 306.27, 8275.8]
      ]
    }],
    outline: [[1730.14, 8263.65], [1730.12, 8263.51], [1717.62, 8265.23], [1719.82, 8277.8], [1722.72, 8277.29], [1723.08, 8281.05], [1733.12, 8280.08], [1732.78, 8276.54], [1733.41, 8276.43], [1736.08, 8275.8], [1733.86, 8263]],
    doors: [
      { on: [[1730.12, 8263.51], [1717.62, 8265.23]], s: 6.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1736.08, 8275.8], [1733.86, 8263]], s: 6.5, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An old house of before 1919 at Sertigerstrasse 30 in Sand (Alphütte in the register, two storeys) with a lower wing
    // on the south-east (ridge 309.9; batches 10 and 9 of 11/1757/932, 172 m²). No photograph shows it (Mapillary has no
    // views here; no web search could be made this round, the search helper is gone): a whitewashed stone ground floor
    // under dark logs, brown shutters and a carved balcony to the valley are guessed after the farms of Sand at the
    // valley's head (whitewashed ground floors under dark logs, shutters, roofs of grey slabs).
    id: 'w328507077', name: 'the alp house at Sertigerstrasse 30',
    exclude: [{ x: 1722.8, z: 8231.1, r: 3 }, { x: 1727.4, z: 8226.4, r: 3 }],
    floor: 299.98, storey: 2.65, base: 298.93, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 302.63, colour: C.logs },
    parts: [
      { ring: [[1728.05, 8226.74], [1729.85, 8235.65], [1716.48, 8237.91], [1715.76, 8226.48], [1722.93, 8225.28]], roof: 0 },
      { ring: [[1722.93, 8225.28], [1722.84, 8224.78], [1730.81, 8223.44], [1731.65, 8228.77], [1728.57, 8229.29]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1728.77, 309.91, 8230.28, 1715.82, 309.91, 8232.46, 1730.74, 308.22, 8236.26],
        [1730.74, 308.22, 8236.26, 1715.82, 309.91, 8232.46, 1715.83, 308.22, 8238.78],
        [1715.83, 308.22, 8238.78, 1715.82, 309.91, 8232.46, 1715.07, 309.91, 8232.59],
        [1715.07, 309.91, 8232.59, 1715.82, 309.91, 8232.46, 1715.01, 307.7, 8225.85],
        [1728.24, 307.78, 8223.87, 1728.19, 307.7, 8223.63, 1722.84, 307.78, 8224.78],
        [1728.19, 307.7, 8223.63, 1722.56, 307.7, 8224.58, 1722.84, 307.78, 8224.78],
        [1722.84, 307.78, 8224.78, 1722.56, 307.7, 8224.58, 1722.93, 307.95, 8225.28],
        [1722.56, 307.7, 8224.58, 1715.01, 307.7, 8225.85, 1722.93, 307.95, 8225.28],
        [1715.01, 307.7, 8225.85, 1715.82, 309.91, 8232.46, 1722.93, 307.95, 8225.28],
        [1715.82, 309.91, 8232.46, 1728.77, 309.91, 8230.28, 1722.93, 307.95, 8225.28],
        [1727.6, 307.95, 8224.49, 1722.93, 307.95, 8225.28, 1728.05, 308.71, 8226.74],
        [1722.93, 307.95, 8225.28, 1728.77, 309.91, 8230.28, 1728.05, 308.71, 8226.74],
        [1728.05, 308.71, 8226.74, 1728.77, 309.91, 8230.28, 1728.8, 308.71, 8226.61],
        [1728.8, 308.71, 8226.61, 1728.77, 309.91, 8230.28, 1729.51, 309.91, 8230.16],
        [1728.77, 309.91, 8230.28, 1730.74, 308.22, 8236.26, 1729.51, 309.91, 8230.16]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1728.57, 307.5, 8229.29, 1728.8, 308.15, 8226.61, 1728.05, 308.15, 8226.74],
        [1728.05, 308.15, 8226.74, 1728.8, 308.15, 8226.61, 1727.6, 307.39, 8224.49],
        [1722.93, 307.39, 8225.28, 1727.6, 307.39, 8224.49, 1722.84, 307.22, 8224.78],
        [1722.84, 307.22, 8224.78, 1727.6, 307.39, 8224.49, 1728.24, 307.22, 8223.87],
        [1727.6, 307.39, 8224.49, 1728.8, 308.15, 8226.61, 1728.24, 307.22, 8223.87],
        [1728.8, 308.15, 8226.61, 1731.25, 308.15, 8226.2, 1728.24, 307.22, 8223.87],
        [1728.19, 307.14, 8223.63, 1728.24, 307.22, 8223.87, 1731.02, 307.14, 8223.15],
        [1728.24, 307.22, 8223.87, 1731.25, 308.15, 8226.2, 1731.02, 307.14, 8223.15],
        [1731.02, 307.14, 8223.15, 1731.25, 308.15, 8226.2, 1731.49, 308.15, 8226.16],
        [1731.49, 308.15, 8226.16, 1731.25, 308.15, 8226.2, 1731.94, 307.44, 8228.97],
        [1731.25, 308.15, 8226.2, 1728.8, 308.15, 8226.61, 1731.94, 307.44, 8228.97],
        [1728.8, 308.15, 8226.61, 1728.57, 307.5, 8229.29, 1731.94, 307.44, 8228.97],
        [1728.57, 307.5, 8229.29, 1728.62, 307.44, 8229.53, 1731.94, 307.44, 8228.97]
      ]
    }],
    outline: [[1722.93, 8225.28], [1715.76, 8226.48], [1716.48, 8237.91], [1729.85, 8235.65], [1728.57, 8229.29], [1731.65, 8228.77], [1730.81, 8223.44], [1722.84, 8224.78]],
    balconies: [
      { on: [[1729.85, 8235.65], [1728.05, 8226.74]], s0: 0.5, s1: 6.25, floors: [302.63, 305.28], depth: 1.1, rail: 'carved' },
      { on: [[1731.65, 8228.77], [1730.81, 8223.44]], s0: 0.5, s1: 4.75, floors: [302.63], depth: 1.1, rail: 'carved' },
      { on: [[1731.65, 8228.77], [1730.81, 8223.44]], s0: 1, s1: 3.75, floors: [305.28], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1715.76, 8226.48], [1716.48, 8237.91]], s: 5.73, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1720.27, 8232.63, 310.81]]
  },
  {
    // The Walserhuus Sertig of before 1919 at Sertigerstrasse 34 in Sand, the hotel and restaurant at the valley's head
    // (Walserhuus in the register, four storeys with its attic): one long volume under a big saddle roof (ridge 315.8;
    // batch 6 of 11/1757/932, 479 m²). No photograph shows it (Mapillary has no views here; no web search could be made
    // this round, the search helper is gone): white render under a top storey of dark logs, green shutters, carved
    // balconies to the valley and the door to the lane are guessed after the farms of Sand at the valley's head
    // (whitewashed ground floors under dark logs, shutters, roofs of grey slabs); the inn's sign stays js/shops.js's.
    id: 'w328506756', name: 'the Walserhuus Sertig',
    exclude: [{ x: 1795.4, z: 8286.9, r: 3 }],
    floor: 301, storey: 3.29, base: 299.95, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 304.29, colour: C.logs },
    parts: [
      { ring: [[1781.84, 8278.74], [1806.66, 8275.46], [1808.71, 8290.96], [1805.99, 8291.32], [1806.47, 8294.97], [1801.23, 8295.67], [1801.41, 8297.04], [1793.4, 8298.1], [1793.24, 8296.84], [1786.17, 8297.78], [1785.67, 8294.01], [1783.89, 8294.25]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1808.71, 312.17, 8290.96, 1807.72, 315.77, 8283.46, 1783.89, 312.17, 8294.25],
        [1783.89, 312.17, 8294.25, 1807.72, 315.77, 8283.46, 1782.9, 315.77, 8286.74],
        [1807.72, 315.77, 8283.46, 1806.66, 312.17, 8275.46, 1782.9, 315.77, 8286.74],
        [1782.9, 315.77, 8286.74, 1806.66, 312.17, 8275.46, 1781.84, 312.17, 8278.74],
        [1786.17, 307.95, 8297.78, 1793.24, 307.95, 8296.85, 1785.67, 307.95, 8294.01],
        [1785.67, 307.95, 8294.01, 1793.24, 307.95, 8296.85, 1805.99, 307.95, 8291.32],
        [1806.47, 307.95, 8294.97, 1805.99, 307.95, 8291.32, 1801.23, 307.95, 8295.67],
        [1805.99, 307.95, 8291.32, 1793.24, 307.95, 8296.85, 1801.23, 307.95, 8295.67],
        [1801.23, 307.95, 8295.67, 1793.24, 307.95, 8296.85, 1801.41, 307.95, 8297.04],
        [1801.41, 307.95, 8297.04, 1793.24, 307.95, 8296.85, 1793.4, 307.95, 8298.1]
      ]
    }],
    outline: [[1781.84, 8278.74], [1806.66, 8275.46], [1808.71, 8290.96], [1805.99, 8291.32], [1806.47, 8294.97], [1801.23, 8295.67], [1801.41, 8297.04], [1793.4, 8298.1], [1793.24, 8296.84], [1786.17, 8297.78], [1785.67, 8294.01], [1783.89, 8294.25]],
    balconies: [
      { on: [[1808.71, 8290.96], [1806.66, 8275.46]], s0: 0.5, s1: 15, floors: [304.29, 307.58], depth: 1.3, rail: 'carved' },
      { on: [[1808.71, 8290.96], [1806.66, 8275.46]], s0: 2.5, s1: 13, floors: [310.87], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[1808.71, 8290.96], [1806.66, 8275.46]], s: 7.82, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1798.92, 8283.72, 316.67]]
  },
  {
    // The big barn of before 1919 at Sertigerstrasse 51.2 in Sand (ridge 310.6; batch 14 of 11/1757/932, 180 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): dark boards over a rubble foot and a hay door are guessed after the barns of the Sertig valley (dark boards
    // over a rubble foot, a hay door).
    id: 'w328507063', name: 'the barn at Sertigerstrasse 51.2',
    exclude: [{ x: 1813.6, z: 8251.8, r: 3 }],
    floor: 300.3, storey: 2.65, base: 299.25, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 302.95, colour: C.barn },
    winUpTo: 302.95,
    parts: [
      { ring: [[1808.85, 8260.39], [1806.97, 8244.7], [1818.28, 8243.35], [1820.15, 8259.04]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1808.63, 308.5, 8260.67, 1814.54, 310.56, 8259.71, 1806.69, 308.5, 8244.48],
        [1814.54, 310.56, 8259.71, 1812.67, 310.56, 8244.02, 1806.69, 308.5, 8244.48],
        [1806.69, 308.5, 8244.48, 1812.67, 310.56, 8244.02, 1812.64, 310.56, 8243.77],
        [1812.64, 310.56, 8243.77, 1812.67, 310.56, 8244.02, 1818.49, 308.72, 8243.07],
        [1818.49, 308.72, 8243.07, 1812.67, 310.56, 8244.02, 1820.43, 308.72, 8259.26],
        [1812.67, 310.56, 8244.02, 1814.54, 310.56, 8259.71, 1820.43, 308.72, 8259.26],
        [1820.43, 308.72, 8259.26, 1814.54, 310.56, 8259.71, 1814.57, 310.56, 8259.96],
        [1814.54, 310.56, 8259.71, 1808.63, 308.5, 8260.67, 1814.57, 310.56, 8259.96]
      ]
    }],
    outline: [[1808.85, 8260.39], [1806.97, 8244.7], [1818.28, 8243.35], [1820.15, 8259.04]],
    doors: [
      { on: [[1818.28, 8243.35], [1806.97, 8244.7]], s: 5.7, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1806.97, 8244.7], [1808.85, 8260.39]], s: 7.9, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 2016 and later at Sertigerstrasse 57.1 in Sand under a saddle roof (ridge 310.7; batch 7 of 11/1757/932,
    // 127 m²). No photograph shows it (Mapillary has no views here; no web search could be made this round, the search
    // helper is gone): a concrete foot under larch boards, a row of small windows and a wide door are guessed after the
    // barns of the Sertig valley (dark boards over a rubble foot, a hay door).
    id: 'w328507064', name: 'the stable at Sertigerstrasse 57.1',
    exclude: [{ x: 1823, z: 8280.6, r: 3 }],
    floor: 300.99, storey: 3.22, base: 299.94, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 304.21, colour: C.larch },
    winUpTo: 304.21,
    parts: [
      { ring: [[1828.89, 8286.11], [1827.39, 8273.98], [1817.09, 8275.25], [1818.58, 8287.38]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1827.39, 307.79, 8273.98, 1817.09, 307.79, 8275.25, 1828.12, 310.67, 8279.86],
        [1817.09, 307.79, 8275.25, 1817.82, 310.67, 8281.13, 1828.12, 310.67, 8279.86],
        [1817.82, 310.67, 8281.13, 1818.58, 307.79, 8287.38, 1828.12, 310.67, 8279.86],
        [1828.12, 310.67, 8279.86, 1818.58, 307.79, 8287.38, 1828.89, 307.79, 8286.11]
      ]
    }],
    outline: [[1828.89, 8286.11], [1827.39, 8273.98], [1817.09, 8275.25], [1818.58, 8287.38]],
    doors: [
      { on: [[1817.09, 8275.25], [1818.58, 8287.38]], s: 6.11, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A farmhouse of before 1919 at Sertigerstrasse 57 in Sand (one storey and its attic in the register) with a lower
    // wing on the north (ridge 309.4; batches 20 and 15 of 11/1757/932, 138 m²). No photograph shows it (Mapillary has no
    // views here; no web search could be made this round, the search helper is gone): a whitewashed stone ground floor
    // under dark logs and green shutters are guessed after the farms of Sand at the valley's head (whitewashed ground
    // floors under dark logs, shutters, roofs of grey slabs).
    id: 'w328507062', name: 'the farmhouse at Sertigerstrasse 57',
    exclude: [{ x: 1834.9, z: 8265.4, r: 3 }, { x: 1830, z: 8265.7, r: 3 }],
    floor: 300.72, storey: 2.65, base: 299.67, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 303.37, colour: C.logs },
    parts: [
      { ring: [[1830.06, 8269.59], [1830.14, 8270.33], [1840.6, 8269.31], [1839.67, 8260.58], [1836.41, 8260.73], [1829.17, 8261.23], [1829.24, 8261.98], [1835.72, 8261.53], [1836.24, 8269.16]], roof: 0 },
      { ring: [[1824.26, 8269.98], [1823.73, 8262.35], [1835.72, 8261.53], [1836.24, 8269.17]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1830.06, 308.19, 8269.59, 1830.14, 308.19, 8270.33, 1830.55, 308.13, 8269.55],
        [1830.14, 308.19, 8270.33, 1836.47, 307.49, 8269.9, 1830.55, 308.13, 8269.55],
        [1830.55, 308.13, 8269.55, 1836.47, 307.49, 8269.9, 1836.24, 307.5, 8269.16],
        [1836.47, 307.49, 8269.9, 1837.5, 307.37, 8269.79, 1836.24, 307.5, 8269.16],
        [1837.5, 307.37, 8269.79, 1840.6, 307.02, 8269.31, 1836.24, 307.5, 8269.16],
        [1836.24, 307.5, 8269.16, 1840.6, 307.02, 8269.31, 1835.72, 307.47, 8261.53],
        [1840.6, 307.02, 8269.31, 1839.67, 307.03, 8260.58, 1835.72, 307.47, 8261.53],
        [1839.67, 307.03, 8260.58, 1836.41, 307.39, 8260.73, 1835.72, 307.47, 8261.53],
        [1836.41, 307.39, 8260.73, 1829.17, 308.19, 8261.23, 1835.72, 307.47, 8261.53],
        [1835.72, 307.47, 8261.53, 1829.17, 308.19, 8261.23, 1829.74, 308.13, 8261.94],
        [1829.17, 308.19, 8261.23, 1829.24, 308.19, 8261.98, 1829.74, 308.13, 8261.94]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1836.41, 308.17, 8260.73, 1835.99, 309.44, 8265.47, 1836.73, 309.44, 8265.42],
        [1836.73, 309.44, 8265.42, 1835.99, 309.44, 8265.47, 1837.04, 308.11, 8269.86],
        [1837.04, 308.11, 8269.86, 1835.99, 309.44, 8265.47, 1823.56, 308.11, 8270.78],
        [1835.99, 309.44, 8265.47, 1824, 309.44, 8266.29, 1823.56, 308.11, 8270.78],
        [1823.56, 308.11, 8270.78, 1824, 309.44, 8266.29, 1823.25, 309.44, 8266.34],
        [1823.25, 309.44, 8266.34, 1824, 309.44, 8266.29, 1822.93, 308.17, 8261.66],
        [1822.93, 308.17, 8261.66, 1824, 309.44, 8266.29, 1829.17, 308.17, 8261.23],
        [1824, 309.44, 8266.29, 1835.99, 309.44, 8265.47, 1829.17, 308.17, 8261.23],
        [1835.99, 309.44, 8265.47, 1836.41, 308.17, 8260.73, 1829.17, 308.17, 8261.23]
      ]
    }],
    outline: [[1829.24, 8261.97], [1823.73, 8262.35], [1824.26, 8269.98], [1830.06, 8269.59], [1830.14, 8270.33], [1840.6, 8269.31], [1839.67, 8260.58], [1836.41, 8260.73], [1829.17, 8261.23]],
    doors: [
      { on: [[1823.73, 8262.35], [1824.26, 8269.98]], s: 3.82, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1830.7, 8267.05, 309.09]]
  },
  {
    // An old house of before 1919 at Sertigerstrasse 38 by the Sutzi, a holiday house today (Ferienhaus in the register,
    // two storeys), of three volumes under their own roofs (ridge 333.8; batches 3 and 4 and 1 of 11/1757/927, 131 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): a whitewashed stone ground floor under dark logs, green shutters and a carved balcony to the valley are
    // guessed after the farms of Sand at the valley's head (whitewashed ground floors under dark logs, shutters, roofs of
    // grey slabs).
    id: 'w328506511', name: 'the holiday house at Sertigerstrasse 38',
    exclude: [{ x: 1831.5, z: 8743.1, r: 3 }, { x: 1837.9, z: 8742.6, r: 3 }, { x: 1837.3, z: 8739.6, r: 3 }],
    floor: 324.15, storey: 2.65, base: 323.1, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 326.8, colour: C.logs },
    parts: [
      { ring: [[1834, 8739.89], [1826.28, 8740.05], [1826.4, 8746.4], [1833.06, 8746.27], [1833.04, 8745.51], [1834, 8745.49]], roof: 0 },
      { ring: [[1834.08, 8745.49], [1841.77, 8745.34], [1841.85, 8739.76], [1833.86, 8739.91]], roof: 1 },
      { ring: [[1833.35, 8739.92], [1833.17, 8736.87], [1840.94, 8736.42], [1841.13, 8739.77]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1837.4, 332.65, 8745.43, 1836.65, 332.65, 8745.44, 1837.42, 332.4, 8746.18],
        [1837.42, 332.4, 8746.18, 1836.65, 332.65, 8745.44, 1833.81, 332.4, 8746.24],
        [1836.65, 332.65, 8745.44, 1834.08, 332.65, 8745.49, 1833.81, 332.4, 8746.24],
        [1834.08, 332.65, 8745.49, 1826.34, 333.47, 8743.15, 1833.81, 332.4, 8746.24],
        [1833.83, 332.14, 8747.01, 1833.81, 332.4, 8746.24, 1825.67, 332.14, 8747.17],
        [1833.81, 332.4, 8746.24, 1826.34, 333.47, 8743.15, 1825.67, 332.14, 8747.17],
        [1825.67, 332.14, 8747.17, 1826.34, 333.47, 8743.15, 1825.59, 333.47, 8743.16],
        [1825.59, 333.47, 8743.16, 1826.34, 333.47, 8743.15, 1825.52, 332.24, 8739.31],
        [1825.52, 332.24, 8739.31, 1826.34, 333.47, 8743.15, 1833.09, 332.24, 8739.17],
        [1837.3, 332.48, 8739.84, 1837.28, 332.24, 8739.09, 1836.55, 332.48, 8739.86],
        [1837.28, 332.24, 8739.09, 1833.09, 332.24, 8739.17, 1836.55, 332.48, 8739.86],
        [1836.55, 332.48, 8739.86, 1833.09, 332.24, 8739.17, 1833.86, 332.48, 8739.91],
        [1833.86, 332.48, 8739.91, 1833.09, 332.24, 8739.17, 1833.86, 332.59, 8740.27],
        [1833.09, 332.24, 8739.17, 1826.34, 333.47, 8743.15, 1833.86, 332.59, 8740.27],
        [1833.86, 332.59, 8740.27, 1826.34, 333.47, 8743.15, 1835.77, 333.47, 8742.97],
        [1826.34, 333.47, 8743.15, 1834.08, 332.65, 8745.49, 1835.77, 333.47, 8742.97]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1834.08, 332.23, 8745.49, 1837.4, 333.81, 8745.43, 1835.77, 333.05, 8742.97],
        [1837.4, 333.81, 8745.43, 1837.3, 333.81, 8739.84, 1835.77, 333.05, 8742.97],
        [1835.77, 333.05, 8742.97, 1837.3, 333.81, 8739.84, 1833.86, 332.17, 8740.27],
        [1833.11, 331.82, 8739.92, 1833.61, 332.06, 8739.91, 1833.09, 331.82, 8739.17],
        [1833.09, 331.82, 8739.17, 1833.61, 332.06, 8739.91, 1837.28, 333.81, 8739.09],
        [1833.61, 332.06, 8739.91, 1833.86, 332.17, 8740.27, 1837.28, 333.81, 8739.09],
        [1833.86, 332.17, 8740.27, 1837.3, 333.81, 8739.84, 1837.28, 333.81, 8739.09],
        [1837.28, 333.81, 8739.09, 1837.3, 333.81, 8739.84, 1842.61, 331.73, 8738.99],
        [1842.61, 331.73, 8738.99, 1837.3, 333.81, 8739.84, 1842.51, 331.82, 8746.08],
        [1837.3, 333.81, 8739.84, 1837.4, 333.81, 8745.43, 1842.51, 331.82, 8746.08],
        [1842.51, 331.82, 8746.08, 1837.4, 333.81, 8745.43, 1837.42, 333.81, 8746.17],
        [1837.4, 333.81, 8745.43, 1834.08, 332.23, 8745.49, 1837.42, 333.81, 8746.17],
        [1837.42, 333.81, 8746.17, 1834.08, 332.23, 8745.49, 1833.23, 331.82, 8746.25],
        [1833.23, 331.82, 8746.25, 1834.08, 332.23, 8745.49, 1833.21, 331.82, 8745.51]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1841.8, 329.47, 8743.74, 1842.37, 329.25, 8743.71, 1841.85, 329.36, 8739.76],
        [1842.37, 329.25, 8743.71, 1841.87, 329.25, 8735.36, 1841.85, 329.36, 8739.76],
        [1841.85, 329.36, 8739.76, 1841.87, 329.25, 8735.36, 1841.13, 329.63, 8739.77],
        [1841.87, 329.25, 8735.36, 1837.08, 331.09, 8736.64, 1841.13, 329.63, 8739.77],
        [1841.13, 329.63, 8739.77, 1837.08, 331.09, 8736.64, 1837.27, 331.09, 8739.84],
        [1837.27, 331.09, 8739.84, 1837.08, 331.09, 8736.64, 1836.55, 330.83, 8739.86],
        [1836.55, 330.83, 8739.86, 1837.08, 331.09, 8736.64, 1833.35, 329.63, 8739.92],
        [1832.35, 329.25, 8739.94, 1833.35, 329.63, 8739.92, 1832.11, 329.25, 8735.94],
        [1833.35, 329.63, 8739.92, 1837.08, 331.09, 8736.64, 1832.11, 329.25, 8735.94],
        [1832.11, 329.25, 8735.94, 1837.08, 331.09, 8736.64, 1837.02, 331.09, 8735.65],
        [1837.08, 331.09, 8736.64, 1841.87, 329.25, 8735.36, 1837.02, 331.09, 8735.65]
      ]
    }],
    outline: [[1833.35, 8739.9], [1826.28, 8740.05], [1826.4, 8746.4], [1833.06, 8746.27], [1833.04, 8745.51], [1834, 8745.49], [1834, 8743.46], [1834.08, 8745.49], [1841.77, 8745.34], [1841.85, 8739.76], [1841.13, 8739.77], [1840.94, 8736.42], [1833.17, 8736.87]],
    balconies: [
      { on: [[1834, 8739.89], [1826.28, 8740.05]], s0: 0.75, s1: 7, floors: [326.8, 329.45], depth: 1.1, rail: 'carved' },
      { on: [[1840.94, 8736.42], [1833.17, 8736.87]], s0: 0.5, s1: 7.25, floors: [326.8], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1841.77, 8745.34], [1841.85, 8739.76]], s: 2.79, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1829.17, 8743.99, 334.37]]
  },
  {
    // An old house of before 1919 at Sertigerstrasse 40 by the Sutzi, a holiday house today (Ferienhaus in the register,
    // one storey and its attic) (ridge 334.1; batch 2 of 11/1757/927, 114 m²). No photograph shows it (Mapillary has no
    // views here; no web search could be made this round, the search helper is gone): a whitewashed ground floor under
    // dark logs, brown shutters and a timber balcony to the valley are guessed after the farms of Sand at the valley's
    // head (whitewashed ground floors under dark logs, shutters, roofs of grey slabs).
    id: 'w328506517', name: 'the holiday house at Sertigerstrasse 40',
    exclude: [{ x: 1839.5, z: 8759.7, r: 3 }],
    floor: 326.42, storey: 2.78, base: 325.37, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 329.2, colour: C.logs },
    parts: [
      { ring: [[1847, 8758], [1835.82, 8753.26], [1831.88, 8762.55], [1836.23, 8764.4], [1836.7, 8763.29], [1843.53, 8766.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1833.05, 334.1, 8757.23, 1833.97, 334.1, 8757.62, 1835.29, 331.96, 8751.95],
        [1835.29, 331.96, 8751.95, 1833.97, 334.1, 8757.62, 1848.31, 331.96, 8757.47],
        [1833.97, 334.1, 8757.62, 1845.15, 334.1, 8762.36, 1848.31, 331.96, 8757.47],
        [1848.31, 331.96, 8757.47, 1845.15, 334.1, 8762.36, 1846.07, 334.1, 8762.75],
        [1846.07, 334.1, 8762.75, 1845.15, 334.1, 8762.36, 1844.06, 332.43, 8767.5],
        [1844.06, 332.43, 8767.5, 1845.15, 334.1, 8762.36, 1837.23, 332.43, 8764.6],
        [1845.15, 334.1, 8762.36, 1833.97, 334.1, 8757.62, 1837.23, 332.43, 8764.6],
        [1836.76, 332.04, 8765.71, 1837.23, 332.43, 8764.6, 1830.57, 332.04, 8763.09],
        [1837.23, 332.43, 8764.6, 1833.97, 334.1, 8757.62, 1830.57, 332.04, 8763.09],
        [1833.97, 334.1, 8757.62, 1833.05, 334.1, 8757.23, 1830.57, 332.04, 8763.09]
      ]
    }],
    outline: [[1847, 8758], [1835.82, 8753.26], [1831.88, 8762.55], [1836.23, 8764.4], [1836.7, 8763.29], [1843.53, 8766.19]],
    balconies: [
      { on: [[1847, 8758], [1835.82, 8753.26]], s0: 0.5, s1: 11.5, floors: [329.2], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1847, 8758], [1835.82, 8753.26]], s: 6.07, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1837.26, 8759.99, 335]]
  },
  {
    // A house of 1919–45 at Sertigerstrasse 51 in Sand (two storeys in the register) with a small lean-to on its east
    // (ridge 308.9; batches 13 and 1 of 11/1757/932, 57 m²). No photograph shows it (Mapillary has no views here; no web
    // search could be made this round, the search helper is gone): cream render under a storey of dark logs, brown
    // shutters and a timber balcony to the valley are guessed after the farms of Sand at the valley's head (whitewashed
    // ground floors under dark logs, shutters, roofs of grey slabs).
    id: 'w328507066', name: 'the house at Sertigerstrasse 51',
    exclude: [{ x: 1851.3, z: 8241.2, r: 3 }, { x: 1847.1, z: 8242.1, r: 3 }],
    floor: 300.51, storey: 3.3, base: 299.46, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 303.81, colour: C.logs },
    parts: [
      { ring: [[1850.56, 8238.36], [1851.75, 8238.11], [1852.97, 8243.93], [1851.78, 8244.18]], roof: 0 },
      { ring: [[1851.78, 8244.18], [1843.51, 8245.91], [1842.3, 8240.09], [1850.56, 8238.36]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1849.88, 307.7, 8244.58, 1850.09, 307.7, 8245.55, 1851.78, 307.14, 8244.18],
        [1848.67, 307.7, 8238.76, 1850.56, 307.14, 8238.36, 1848.46, 307.7, 8237.78],
        [1848.46, 307.7, 8237.78, 1850.56, 307.14, 8238.36, 1852.53, 306.49, 8236.93],
        [1850.56, 307.14, 8238.36, 1851.78, 307.14, 8244.18, 1852.53, 306.49, 8236.93],
        [1852.53, 306.49, 8236.93, 1851.78, 307.14, 8244.18, 1854.15, 306.49, 8244.71],
        [1851.78, 307.14, 8244.18, 1850.09, 307.7, 8245.55, 1854.15, 306.49, 8244.71]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1842.92, 308.85, 8243.06, 1851.19, 308.85, 8241.34, 1851.34, 307.6, 8237.18],
        [1851.34, 307.6, 8237.18, 1851.19, 308.85, 8241.34, 1852.16, 308.85, 8241.13],
        [1852.16, 308.85, 8241.13, 1851.19, 308.85, 8241.34, 1852.96, 307.6, 8244.95],
        [1851.19, 308.85, 8241.34, 1842.92, 308.85, 8243.06, 1852.96, 307.6, 8244.95],
        [1852.96, 307.6, 8244.95, 1842.92, 308.85, 8243.06, 1842.74, 307.6, 8247.09],
        [1842.74, 307.6, 8247.09, 1842.92, 308.85, 8243.06, 1841.94, 308.85, 8243.27],
        [1841.94, 308.85, 8243.27, 1842.92, 308.85, 8243.06, 1841.11, 307.6, 8239.31],
        [1842.92, 308.85, 8243.06, 1851.34, 307.6, 8237.18, 1841.11, 307.6, 8239.31]
      ]
    }],
    outline: [[1842.3, 8240.09], [1843.51, 8245.91], [1852.97, 8243.93], [1851.75, 8238.11]],
    balconies: [
      { on: [[1842.3, 8240.09], [1843.51, 8245.91]], s0: 0.5, s1: 5.25, floors: [303.81], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1850.56, 8238.36], [1842.3, 8240.09]], s: 4.22, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1848.4, 8241, 309.75]]
  },
  {
    // An old house of before 1919 at Sertigerstrasse 36a by the Sutzi (one storey and its attic in the register) (ridge
    // 332.9; batch 1 of 11/1757/928, 61 m²). No photograph shows it (Mapillary has no views here; no web search could be
    // made this round, the search helper is gone): a whitewashed stone ground floor under dark logs and brown shutters are
    // guessed after the farms of Sand at the valley's head (whitewashed ground floors under dark logs, shutters, roofs of
    // grey slabs).
    id: 'w328506513', name: 'the house at Sertigerstrasse 36a',
    exclude: [{ x: 1846.6, z: 8726.3, r: 3 }],
    floor: 323.67, storey: 2.65, base: 322.62, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 326.32, colour: C.logs },
    parts: [
      { ring: [[1849.06, 8731.44], [1850.7, 8722.67], [1844.04, 8721.3], [1842.38, 8730.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1845.67, 332.89, 8731.82, 1845.85, 332.89, 8730.84, 1841.21, 330.9, 8730.99],
        [1845.85, 332.89, 8730.84, 1847.5, 332.89, 8722.01, 1841.21, 330.9, 8730.99],
        [1841.21, 330.9, 8730.99, 1847.5, 332.89, 8722.01, 1843.24, 330.9, 8720.11],
        [1843.24, 330.9, 8720.11, 1847.5, 332.89, 8722.01, 1847.68, 332.89, 8721.03],
        [1847.68, 332.89, 8721.03, 1847.5, 332.89, 8722.01, 1851.86, 330.9, 8721.89],
        [1847.5, 332.89, 8722.01, 1845.85, 332.89, 8730.84, 1851.86, 330.9, 8721.89],
        [1851.86, 330.9, 8721.89, 1845.85, 332.89, 8730.84, 1849.86, 330.9, 8732.6],
        [1845.85, 332.89, 8730.84, 1845.67, 332.89, 8731.82, 1849.86, 330.9, 8732.6]
      ]
    }],
    outline: [[1849.06, 8731.44], [1850.7, 8722.67], [1844.04, 8721.3], [1842.38, 8730.19]],
    doors: [
      { on: [[1842.38, 8730.19], [1849.06, 8731.44]], s: 3.4, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1847.26, 8728.21, 333.79]]
  },
  {
    // A barn of before 1919 at Sertigerstrasse 39.4 on the Fuggslücher above Sertig Dörfli, with a lower lean-to on the
    // west (ridge 342.1; batches 1 and 0 of 11/1758/939, 58 m²). No photograph shows it (Mapillary has no views here; no
    // web search could be made this round, the search helper is gone): grey weathered boards over a rubble foot and a hay
    // door are guessed after the alp huts and stables round Davos (grey weathered logs and boards on rubble feet, small
    // windows, roofs of grey slabs).
    id: 'w328493032', name: 'the barn at Sertigerstrasse 39.4',
    exclude: [{ x: 1846.8, z: 7533.1, r: 3 }, { x: 1843.9, z: 7535.8, r: 3 }],
    floor: 332.5, storey: 2.73, base: 331.45, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 335.23, colour: C.greyLogs },
    winUpTo: 335.23,
    parts: [
      { ring: [[1851.37, 7532.92], [1847.3, 7537.7], [1842.13, 7533.31], [1846.2, 7528.53]], roof: 0 },
      { ring: [[1842.13, 7533.31], [1840.46, 7535.27], [1844.93, 7539.07], [1846.59, 7537.1]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1843.92, 342.09, 7536.14, 1844.57, 342.09, 7535.38, 1840.72, 340.77, 7533.43],
        [1844.57, 342.09, 7535.38, 1848.63, 342.09, 7530.59, 1840.72, 340.77, 7533.43],
        [1840.72, 340.77, 7533.43, 1848.63, 342.09, 7530.59, 1846.08, 340.77, 7527.12],
        [1846.08, 340.77, 7527.12, 1848.63, 342.09, 7530.59, 1849.28, 342.09, 7529.83],
        [1849.28, 342.09, 7529.83, 1848.63, 342.09, 7530.59, 1852.78, 340.77, 7532.8],
        [1852.78, 340.77, 7532.8, 1848.63, 342.09, 7530.59, 1847.42, 340.77, 7539.11],
        [1848.63, 342.09, 7530.59, 1844.57, 342.09, 7535.38, 1847.42, 340.77, 7539.11],
        [1844.57, 342.09, 7535.38, 1843.92, 342.09, 7536.14, 1847.42, 340.77, 7539.11]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1843.42, 339.8, 7531.8, 1842.66, 339.8, 7531.15, 1842.13, 338.97, 7533.31],
        [1848.59, 339.8, 7536.19, 1847.3, 338.97, 7537.7, 1848.65, 339.8, 7536.23],
        [1848.65, 339.8, 7536.23, 1847.3, 338.97, 7537.7, 1845.04, 337.48, 7540.48],
        [1847.3, 338.97, 7537.7, 1846.59, 338.97, 7537.1, 1845.04, 337.48, 7540.48],
        [1846.59, 338.97, 7537.1, 1842.13, 338.97, 7533.31, 1845.04, 337.48, 7540.48],
        [1845.04, 337.48, 7540.48, 1842.13, 338.97, 7533.31, 1839.05, 337.48, 7535.39],
        [1842.13, 338.97, 7533.31, 1842.66, 339.8, 7531.15, 1839.05, 337.48, 7535.39]
      ]
    }],
    outline: [[1846.2, 7528.53], [1840.46, 7535.27], [1844.93, 7539.07], [1846.59, 7537.1], [1847.3, 7537.7], [1851.37, 7532.92]],
    doors: [
      { on: [[1846.2, 7528.53], [1842.13, 7533.31]], s: 3.14, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1851.37, 7532.92], [1846.2, 7528.53]], s: 3.39, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The alp building at Sertigerstrasse 47 in Sand (Alpgebäude in the register) with its lower wing on the east (ridge
    // 310.5; batches 17 and 16 of 11/1757/932, 168 m²). No photograph shows it (Mapillary has no views here; no web search
    // could be made this round, the search helper is gone): grey weathered boards over a rubble foot, a row of small
    // windows and a stable door are guessed after the alp huts and stables round Davos (grey weathered logs and boards on
    // rubble feet, small windows, roofs of grey slabs).
    id: 'w328507069', name: 'the alp building at Sertigerstrasse 47',
    exclude: [{ x: 1845, z: 8214, r: 3 }, { x: 1850.7, z: 8213.1, r: 3 }],
    floor: 299.53, storey: 2.96, base: 298.48, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 302.49, colour: C.greyLogs },
    winUpTo: 302.49,
    parts: [
      { ring: [[1844.73, 8207.56], [1849.53, 8207.22], [1850.44, 8220.13], [1840.48, 8220.84], [1839.59, 8208.19]], roof: 0 },
      { ring: [[1849.57, 8207.86], [1853.26, 8207.61], [1853.97, 8218.45], [1850.34, 8218.69]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1845.62, 310.5, 8220.48, 1844.71, 310.5, 8207.56, 1838.52, 308.43, 8207.32],
        [1838.52, 308.43, 8207.32, 1844.71, 310.5, 8207.56, 1844.63, 310.5, 8206.56],
        [1844.63, 310.5, 8206.56, 1844.71, 310.5, 8207.56, 1850.45, 308.43, 8206.15],
        [1850.45, 308.43, 8206.15, 1844.71, 310.5, 8207.56, 1851.5, 308.43, 8221.06],
        [1844.71, 310.5, 8207.56, 1845.62, 310.5, 8220.48, 1851.5, 308.43, 8221.06],
        [1851.5, 308.43, 8221.06, 1845.62, 310.5, 8220.48, 1845.69, 310.5, 8221.47],
        [1845.69, 310.5, 8221.47, 1845.62, 310.5, 8220.48, 1839.55, 308.43, 8221.9],
        [1845.62, 310.5, 8220.48, 1838.52, 308.43, 8207.32, 1839.55, 308.43, 8221.9],
        [1850.44, 308.79, 8220.13, 1845.62, 310.5, 8220.47, 1845.46, 310.45, 8220.49]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1850.39, 308.68, 8219.44, 1854.76, 307.42, 8219.15, 1850.34, 308.68, 8218.69],
        [1854.76, 307.42, 8219.15, 1853.95, 307.42, 8206.82, 1850.34, 308.68, 8218.69],
        [1850.34, 308.68, 8218.69, 1853.95, 307.42, 8206.82, 1849.57, 308.7, 8207.86],
        [1849.57, 308.7, 8207.86, 1853.95, 307.42, 8206.82, 1849.53, 308.7, 8207.22],
        [1846.52, 309.56, 8207.43, 1849.53, 308.7, 8207.22, 1846.51, 309.56, 8207.31],
        [1849.53, 308.7, 8207.22, 1853.95, 307.42, 8206.82, 1846.51, 309.56, 8207.31]
      ]
    }],
    outline: [[1839.59, 8208.19], [1840.48, 8220.84], [1850.44, 8220.13], [1850.34, 8218.69], [1853.97, 8218.45], [1853.26, 8207.61], [1849.58, 8207.86], [1849.53, 8207.22], [1844.73, 8207.56]],
    doors: [
      { on: [[1840.48, 8220.84], [1850.44, 8220.13]], s: 4.99, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A log house of 1946–60 at Sertigerstrasse 49 in Sand (Blockhaus in the register, one storey) (ridge 308.3; batch 0
    // of 11/1758/932, 56 m²). No photograph shows it (Mapillary has no views here; no web search could be made this round,
    // the search helper is gone): dark logs over a rubble foot and a row of small windows with green shutters are guessed
    // after the holiday chalets of the Sertig valley (render under larch boards or logs, shutters, timber balconies to the
    // valley).
    id: 'w328507068', name: 'the log house at Sertigerstrasse 49',
    exclude: [{ x: 1854.5, z: 8226.5, r: 3 }],
    floor: 300.93, storey: 2.65, base: 299.88, colour: C.stone, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 303.58, colour: C.logs },
    winUpTo: 303.58,
    parts: [
      { ring: [[1851.37, 8231.7], [1858.62, 8230.73], [1857.36, 8221.33], [1855.22, 8221.62], [1855.51, 8224.11], [1850.45, 8224.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1858.64, 308.3, 8227.12, 1858.14, 308.3, 8227.18, 1859.18, 306.68, 8231.17],
        [1859.18, 306.68, 8231.17, 1858.14, 308.3, 8227.18, 1850.94, 306.68, 8232.26],
        [1858.14, 308.3, 8227.18, 1850.9, 308.3, 8228.15, 1850.94, 306.68, 8232.26],
        [1850.94, 306.68, 8232.26, 1850.9, 308.3, 8228.15, 1850.4, 308.3, 8228.21],
        [1850.4, 308.3, 8228.21, 1850.9, 308.3, 8228.15, 1849.89, 306.73, 8224.35],
        [1849.89, 306.73, 8224.35, 1850.9, 308.3, 8228.15, 1854.95, 306.73, 8223.68],
        [1850.9, 308.3, 8228.15, 1858.14, 308.3, 8227.18, 1854.95, 306.73, 8223.68],
        [1858.14, 308.3, 8227.18, 1858.64, 308.3, 8227.12, 1854.95, 306.73, 8223.68],
        [1854.67, 305.72, 8221.19, 1854.95, 306.73, 8223.68, 1857.79, 305.72, 8220.77],
        [1854.95, 306.73, 8223.68, 1858.64, 308.3, 8227.12, 1857.79, 305.72, 8220.77]
      ]
    }],
    outline: [[1851.37, 8231.7], [1858.62, 8230.73], [1857.36, 8221.33], [1855.22, 8221.62], [1855.51, 8224.11], [1850.45, 8224.78]],
    doors: [
      { on: [[1851.37, 8231.7], [1858.62, 8230.73]], s: 3.66, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1855.64, 8226.61, 309.2]]
  },
  {
    // A barn of before 1919 at Sertigerstrasse 36.1 by the Sutzi (ridge 333.5; batch 6 of 11/1757/927, 100 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): dark boards over a rubble foot and a hay door are guessed after the barns of the Sertig valley (dark boards
    // over a rubble foot, a hay door).
    id: 'w328506512', name: 'the barn at Sertigerstrasse 36.1',
    exclude: [{ x: 1854.8, z: 8738.2, r: 3 }],
    floor: 324.1, storey: 2.65, base: 323.05, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 326.75, colour: C.barn },
    winUpTo: 326.75,
    parts: [
      { ring: [[1861.58, 8736.38], [1852.55, 8731.62], [1847.89, 8740.11], [1857.08, 8744.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1860.19, 333.52, 8741.17, 1859.31, 333.52, 8740.7, 1857.5, 332.2, 8746.29],
        [1859.31, 333.52, 8740.7, 1850.19, 333.52, 8735.91, 1857.5, 332.2, 8746.29],
        [1857.5, 332.2, 8746.29, 1850.19, 333.52, 8735.91, 1846.52, 332.2, 8740.52],
        [1846.52, 332.2, 8740.52, 1850.19, 333.52, 8735.91, 1849.31, 333.52, 8735.44],
        [1849.31, 333.52, 8735.44, 1850.19, 333.52, 8735.91, 1852.14, 331.46, 8730.28],
        [1850.19, 333.52, 8735.91, 1859.31, 333.52, 8740.7, 1852.14, 331.46, 8730.28],
        [1852.14, 331.46, 8730.28, 1859.31, 333.52, 8740.7, 1862.93, 331.46, 8735.96],
        [1859.31, 333.52, 8740.7, 1860.19, 333.52, 8741.17, 1862.93, 331.46, 8735.96]
      ]
    }],
    outline: [[1861.58, 8736.38], [1852.55, 8731.62], [1847.89, 8740.11], [1857.08, 8744.94]],
    doors: [
      { on: [[1847.89, 8740.11], [1857.08, 8744.94]], s: 5.19, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of before 1919 at Sertigerstrasse 42.5 by the Sutzi under a gentle roof (ridge 336.8; batch 5 of 11/1757/927,
    // 67 m²). No photograph shows it (Mapillary has no views here; no web search could be made this round, the search
    // helper is gone): grey weathered boards over a rubble foot and a hay door are guessed after the alp huts and stables
    // round Davos (grey weathered logs and boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w1530555725', name: 'the barn at Sertigerstrasse 42.5',
    exclude: [{ x: 1856.3, z: 8796.2, r: 3 }],
    floor: 330.17, storey: 2.77, base: 329.12, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 332.94, colour: C.greyLogs },
    winUpTo: 332.94,
    parts: [
      { ring: [[1851.62, 8800.63], [1855.35, 8789.93], [1860.95, 8791.88], [1857.22, 8802.58]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1855.35, 336.75, 8789.93, 1851.62, 336.75, 8800.63, 1860.95, 336.07, 8791.88],
        [1860.95, 336.07, 8791.88, 1851.62, 336.75, 8800.63, 1857.22, 336.07, 8802.58]
      ]
    }],
    outline: [[1851.62, 8800.63], [1855.35, 8789.93], [1860.95, 8791.88], [1857.22, 8802.58]],
    doors: [
      { on: [[1855.35, 8789.93], [1851.62, 8800.63]], s: 5.67, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1857.22, 8802.58], [1860.95, 8791.88]], s: 5.67, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A holiday house of 1961–70 at Sertigerstrasse 55 in Sand (Ferienhaus in the register, one storey and its attic)
    // (ridge 309.3; batch 2 of 11/1758/932, 71 m²). No photograph shows it (Mapillary has no views here; no web search
    // could be made this round, the search helper is gone): white render under larch boards, brown shutters and a timber
    // balcony to the valley are guessed after the holiday chalets of the Sertig valley (render under larch boards or logs,
    // shutters, timber balconies to the valley).
    id: 'w328507065', name: 'the holiday house at Sertigerstrasse 55',
    exclude: [{ x: 1857.7, z: 8264.6, r: 3 }],
    floor: 302.18, storey: 2.66, base: 301.13, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 304.84, colour: C.larch },
    parts: [
      { ring: [[1853.3, 8269.35], [1858.03, 8269.25], [1858, 8267.96], [1862.23, 8267.77], [1862.05, 8259.85], [1859.59, 8259.9], [1859.6, 8260.97], [1853.11, 8261.12]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1852.81, 307.72, 8269.87, 1853.19, 309.34, 8264.42, 1852.69, 309.34, 8264.43],
        [1852.69, 309.34, 8264.43, 1853.19, 309.34, 8264.42, 1852.6, 308.11, 8260.63],
        [1852.6, 308.11, 8260.63, 1853.19, 309.34, 8264.42, 1859.1, 308.11, 8260.48],
        [1853.19, 309.34, 8264.42, 1862.15, 309.34, 8264.22, 1859.1, 308.11, 8260.48],
        [1859.09, 307.76, 8259.41, 1859.1, 308.11, 8260.48, 1862.54, 307.76, 8259.34],
        [1859.1, 308.11, 8260.48, 1862.15, 309.34, 8264.22, 1862.54, 307.76, 8259.34],
        [1862.54, 307.76, 8259.34, 1862.15, 309.34, 8264.22, 1862.65, 309.34, 8264.21],
        [1862.65, 309.34, 8264.21, 1862.15, 309.34, 8264.22, 1862.74, 308.14, 8268.24],
        [1862.74, 308.14, 8268.24, 1862.15, 309.34, 8264.22, 1858.51, 308.11, 8268.43],
        [1862.15, 309.34, 8264.22, 1853.19, 309.34, 8264.42, 1858.51, 308.11, 8268.43],
        [1853.19, 309.34, 8264.42, 1852.81, 307.72, 8269.87, 1858.51, 308.11, 8268.43],
        [1858.51, 308.11, 8268.43, 1852.81, 307.72, 8269.87, 1858.54, 307.72, 8269.74]
      ]
    }],
    outline: [[1853.3, 8269.35], [1858.03, 8269.25], [1858, 8267.96], [1862.23, 8267.77], [1862.05, 8259.85], [1859.59, 8259.9], [1859.6, 8260.97], [1853.11, 8261.12]],
    balconies: [
      { on: [[1853.11, 8261.12], [1853.3, 8269.35]], s0: 0.5, s1: 7.5, floors: [304.84], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1862.23, 8267.77], [1862.05, 8259.85]], s: 3.96, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1856.2, 8265.25, 310.24]]
  },
  {
    // An old house of before 1919 at Sertigerstrasse 36 by the Sutzi (one storey and its attic in the register) (ridge
    // 333.0; batch 0 of 11/1757/928, 73 m²). No photograph shows it (Mapillary has no views here; no web search could be
    // made this round, the search helper is gone): a whitewashed stone ground floor under dark logs, green shutters and a
    // carved balcony to the valley are guessed after the farms of Sand at the valley's head (whitewashed ground floors
    // under dark logs, shutters, roofs of grey slabs).
    id: 'w328506514', name: 'the house at Sertigerstrasse 36',
    exclude: [{ x: 1865.2, z: 8728.7, r: 3 }],
    floor: 323.04, storey: 2.65, base: 321.99, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 325.69, colour: C.logs },
    parts: [
      { ring: [[1865.99, 8734.93], [1870.65, 8727.26], [1862.83, 8722.5], [1859.59, 8727.85], [1862.43, 8729.54], [1860.94, 8731.86]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1862.5, 330.59, 8721.13, 1868.04, 333.03, 8725.67, 1868.56, 333.03, 8724.81],
        [1868.56, 333.03, 8724.81, 1868.04, 333.03, 8725.67, 1872.03, 331.26, 8726.92],
        [1868.04, 333.03, 8725.67, 1863.38, 333.02, 8733.34, 1872.03, 331.26, 8726.92],
        [1872.03, 331.26, 8726.92, 1863.38, 333.02, 8733.34, 1866.33, 331.26, 8736.3],
        [1866.33, 331.26, 8736.3, 1863.38, 333.02, 8733.34, 1862.86, 333.02, 8734.2],
        [1862.86, 333.02, 8734.2, 1863.38, 333.02, 8733.34, 1859.54, 331.69, 8732.18],
        [1859.54, 331.69, 8732.18, 1863.38, 333.02, 8733.34, 1861.03, 331.72, 8729.87],
        [1863.38, 333.02, 8733.34, 1868.04, 333.03, 8725.67, 1861.03, 331.72, 8729.87],
        [1868.04, 333.03, 8725.67, 1862.5, 330.59, 8721.13, 1861.03, 331.72, 8729.87],
        [1861.03, 331.72, 8729.87, 1862.5, 330.59, 8721.13, 1858.21, 330.59, 8728.19]
      ]
    }],
    outline: [[1865.99, 8734.93], [1870.65, 8727.26], [1862.83, 8722.5], [1859.59, 8727.85], [1862.43, 8729.54], [1860.94, 8731.86]],
    balconies: [
      { on: [[1870.65, 8727.26], [1862.83, 8722.5]], s0: 0.5, s1: 8.5, floors: [325.69, 328.34], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1865.99, 8734.93], [1870.65, 8727.26]], s: 4.49, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1865.8, 8727.63, 333.93]]
  },
  {
    // A small house of 1919–45 at Sertigerstrasse 42c by the Sutzi (one storey and its attic in the register) (ridge
    // 336.0; batch 0 of 11/1757/927, 53 m²). No photograph shows it (Mapillary has no views here; no web search could be
    // made this round, the search helper is gone): cream render under larch boards, green shutters and a timber balcony to
    // the valley are guessed after the holiday chalets of the Sertig valley (render under larch boards or logs, shutters,
    // timber balconies to the valley).
    id: 'w328506516', name: 'the house at Sertigerstrasse 42c',
    exclude: [{ x: 1863.3, z: 8779.1, r: 3 }],
    floor: 328.15, storey: 3.06, base: 327.1, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 331.21, colour: C.larch },
    parts: [
      { ring: [[1864.96, 8784.08], [1867.73, 8776.6], [1861.52, 8774.3], [1858.75, 8781.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1861.85, 336, 8782.93, 1864.62, 336, 8775.45, 1861.08, 334.31, 8773.34],
        [1861.08, 334.31, 8773.34, 1864.62, 336, 8775.45, 1864.88, 336, 8774.75],
        [1864.88, 336, 8774.75, 1864.62, 336, 8775.45, 1868.7, 334.31, 8776.16],
        [1868.7, 334.31, 8776.16, 1864.62, 336, 8775.45, 1865.4, 334.31, 8785.04],
        [1864.62, 336, 8775.45, 1861.85, 336, 8782.93, 1865.4, 334.31, 8785.04],
        [1865.4, 334.31, 8785.04, 1861.85, 336, 8782.93, 1861.59, 336, 8783.63],
        [1861.59, 336, 8783.63, 1861.85, 336, 8782.93, 1857.78, 334.31, 8782.22],
        [1861.85, 336, 8782.93, 1861.08, 334.31, 8773.34, 1857.78, 334.31, 8782.22]
      ]
    }],
    outline: [[1864.96, 8784.08], [1867.73, 8776.6], [1861.52, 8774.3], [1858.75, 8781.78]],
    balconies: [
      { on: [[1867.73, 8776.6], [1861.52, 8774.3]], s0: 0.5, s1: 6, floors: [331.21], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1861.52, 8774.3], [1858.75, 8781.78]], s: 3.99, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1862.88, 8777.55, 336.9]]
  },
  {
    // A small alp stable of before 1919 at Stadleralpaweg 23.1 on the Witibärgmeder (ridge 676.8; batch 0 of 11/1758/965,
    // 38 m²). No photograph shows it (Mapillary has no views here; no web search could be made this round, the search
    // helper is gone): grey weathered boards over a rubble foot and a hay door are guessed after the alp huts and stables
    // round Davos (grey weathered logs and boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w420322365', name: 'the alp stable at Stadleralpaweg 23.1',
    exclude: [{ x: 1871.7, z: 4643.8, r: 3 }],
    floor: 670.5, storey: 2.65, base: 669.45, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 673.15, colour: C.greyLogs },
    winUpTo: 673.15,
    parts: [
      { ring: [[1871.31, 4648.31], [1875.69, 4645.89], [1872.06, 4639.31], [1867.68, 4641.73]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1869.55, 676.77, 4646.15, 1869.98, 676.77, 4645.91, 1867, 675.09, 4641.53],
        [1867, 675.09, 4641.53, 1869.98, 676.77, 4645.91, 1872.26, 675.09, 4638.63],
        [1869.98, 676.77, 4645.91, 1874.37, 676.77, 4643.49, 1872.26, 675.09, 4638.63],
        [1872.26, 675.09, 4638.63, 1874.37, 676.77, 4643.49, 1874.81, 676.77, 4643.25],
        [1874.81, 676.77, 4643.25, 1874.37, 676.77, 4643.49, 1876.37, 675.93, 4646.09],
        [1874.37, 676.77, 4643.49, 1869.98, 676.77, 4645.91, 1876.37, 675.93, 4646.09],
        [1876.37, 675.93, 4646.09, 1869.98, 676.77, 4645.91, 1871.11, 675.93, 4648.99],
        [1869.98, 676.77, 4645.91, 1869.55, 676.77, 4646.15, 1871.11, 675.93, 4648.99]
      ]
    }],
    outline: [[1871.31, 4648.31], [1875.69, 4645.89], [1872.06, 4639.31], [1867.68, 4641.73]],
    doors: [
      { on: [[1871.31, 4648.31], [1875.69, 4645.89]], s: 2.5, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1867.68, 4641.73], [1871.31, 4648.31]], s: 3.76, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1946–60 at Sertigerstrasse 59 at the foot of Hinter den Eggen (one storey and its attic in the register)
    // (ridge 313.7; batch 0 of 11/1758/930, 72 m²). No photograph shows it (Mapillary has no views here; no web search
    // could be made this round, the search helper is gone): cream render under larch boards, green shutters and a timber
    // balcony to the valley are guessed after the holiday chalets of the Sertig valley (render under larch boards or logs,
    // shutters, timber balconies to the valley).
    id: 'w328507073', name: 'the house at Sertigerstrasse 59',
    exclude: [{ x: 1873.3, z: 8461.8, r: 3 }],
    floor: 307.04, storey: 2.65, base: 305.99, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 309.69, colour: C.larch },
    parts: [
      { ring: [[1875.24, 8456.2], [1868.09, 8458.58], [1870.47, 8466.77], [1875.26, 8465.49], [1875.76, 8467.4], [1878.53, 8466.61]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1868.25, 313.71, 8462.75, 1869.22, 313.71, 8462.47, 1866.86, 311.89, 8457.94],
        [1866.86, 311.89, 8457.94, 1869.22, 313.71, 8462.47, 1875.89, 311.72, 8454.93],
        [1869.22, 313.71, 8462.47, 1876.57, 313.71, 8460.42, 1875.89, 311.72, 8454.93],
        [1875.89, 311.72, 8454.93, 1876.57, 313.71, 8460.42, 1877.53, 313.71, 8460.15],
        [1877.53, 313.71, 8460.15, 1876.57, 313.71, 8460.42, 1879.79, 311.47, 8467.29],
        [1875.05, 311.47, 8468.64, 1879.79, 311.47, 8467.29, 1874.54, 312.07, 8466.71],
        [1879.79, 311.47, 8467.29, 1876.57, 313.71, 8460.42, 1874.54, 312.07, 8466.71],
        [1876.57, 313.71, 8460.42, 1869.22, 313.71, 8462.47, 1874.54, 312.07, 8466.71],
        [1874.54, 312.07, 8466.71, 1869.22, 313.71, 8462.47, 1869.78, 312.08, 8467.99],
        [1869.22, 313.71, 8462.47, 1868.25, 313.71, 8462.75, 1869.78, 312.08, 8467.99]
      ]
    }],
    outline: [[1875.24, 8456.2], [1868.09, 8458.58], [1870.47, 8466.77], [1875.26, 8465.49], [1875.76, 8467.4], [1878.53, 8466.61]],
    balconies: [
      { on: [[1868.09, 8458.58], [1870.47, 8466.77]], s0: 0.5, s1: 8, floors: [309.69], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1868.09, 8458.58], [1870.47, 8466.77]], s: 4.26, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1871.74, 8462.71, 314.61]]
  },
  {
    // A farmhouse of before 1919 at Sertigerstrasse 42b by the Sutzi (one storey and its attic in the register) with a
    // lower wing on the west and a flat-roofed annex on the east (ridge 337.3; batches 2 and 1 and 0 of 11/1758/927, 241
    // m²). No photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper
    // is gone): a whitewashed stone ground floor under dark logs, brown shutters and a carved balcony to the valley are
    // guessed after the farms of Sand at the valley's head (whitewashed ground floors under dark logs, shutters, roofs of
    // grey slabs).
    id: 'w328506515', name: 'the farmhouse at Sertigerstrasse 42b',
    exclude: [{ x: 1876.1, z: 8755, r: 3 }, { x: 1888.5, z: 8760.7, r: 3 }, { x: 1880.7, z: 8758.2, r: 3 }],
    floor: 324.99, storey: 3.2, base: 323.94, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 328.19, colour: C.logs },
    parts: [
      { ring: [[1882.55, 8752.63], [1882.97, 8752.01], [1876.47, 8747.47], [1869.09, 8758.05], [1875.6, 8762.6], [1876.02, 8761.98], [1873.12, 8759.95], [1879.64, 8750.6]], roof: 0 },
      { ring: [[1883.26, 8763.7], [1888.31, 8767.22], [1893.7, 8759.49], [1886.3, 8754.33], [1885.87, 8754.95], [1888.22, 8756.59]], top: 332.98 },
      { ring: [[1879.64, 8750.6], [1888.22, 8756.59], [1881.7, 8765.94], [1873.12, 8759.95]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1882.55, 334.5, 8752.63, 1882.97, 334.5, 8752.01, 1879.64, 334.07, 8750.6],
        [1876.02, 334.5, 8761.98, 1873.12, 334.07, 8759.95, 1875.6, 334.5, 8762.6],
        [1875.6, 334.5, 8762.6, 1873.12, 334.07, 8759.95, 1869.09, 333.54, 8758.05],
        [1873.12, 334.07, 8759.95, 1879.64, 334.07, 8750.6, 1869.09, 333.54, 8758.05],
        [1869.09, 333.54, 8758.05, 1879.64, 334.07, 8750.6, 1876.47, 333.54, 8747.47],
        [1879.64, 334.07, 8750.6, 1882.97, 334.5, 8752.01, 1876.47, 333.54, 8747.47]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1889.27, 335.43, 8756.4, 1885.49, 337.34, 8760.5, 1886.11, 337.34, 8760.93],
        [1886.11, 337.34, 8760.93, 1885.49, 337.34, 8760.5, 1881.89, 334.69, 8766.98],
        [1885.49, 337.34, 8760.5, 1876.91, 337.34, 8754.52, 1881.89, 334.69, 8766.98],
        [1881.89, 334.69, 8766.98, 1876.91, 337.34, 8754.52, 1872.08, 334.69, 8760.14],
        [1872.08, 334.69, 8760.14, 1876.91, 337.34, 8754.52, 1876.3, 337.34, 8754.09],
        [1876.3, 337.34, 8754.09, 1876.91, 337.34, 8754.52, 1879.46, 335.43, 8749.56],
        [1876.91, 337.34, 8754.52, 1885.49, 337.34, 8760.5, 1879.46, 335.43, 8749.56],
        [1885.49, 337.34, 8760.5, 1889.27, 335.43, 8756.4, 1879.46, 335.43, 8749.56]
      ]
    }],
    outline: [[1876.02, 8761.98], [1881.7, 8765.94], [1883.26, 8763.7], [1888.31, 8767.22], [1893.7, 8759.49], [1886.3, 8754.33], [1885.87, 8754.95], [1882.55, 8752.63], [1882.97, 8752.01], [1876.47, 8747.47], [1869.09, 8758.05], [1875.6, 8762.6]],
    balconies: [
      { on: [[1882.97, 8752.01], [1876.47, 8747.47]], s0: 0.5, s1: 7.25, floors: [328.19], depth: 1.1, rail: 'carved' },
      { on: [[1882.97, 8752.01], [1876.47, 8747.47]], s0: 0.5, s1: 5.25, floors: [331.39], depth: 1.1, rail: 'carved' },
      { on: [[1893.7, 8759.49], [1886.3, 8754.33]], s0: 0.5, s1: 8.5, floors: [328.19], depth: 1.1, rail: 'carved' },
      { on: [[1888.22, 8756.59], [1879.64, 8750.6]], s0: 3, s1: 6.75, floors: [328.19, 331.39], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1876.47, 8747.47], [1869.09, 8758.05]], s: 6.45, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1883.19, 8757.8, 338.24]]
  },
  {
    // An old house of before 1919 at Sertigerstrasse 44, the highest of the Sutzi's (one storey and its attic in the
    // register) (ridge 349.2; batch 2 of 11/1758/926, 85 m²). No photograph shows it (Mapillary has no views here; no web
    // search could be made this round, the search helper is gone): a whitewashed stone ground floor under dark logs, green
    // shutters and a carved balcony to the valley are guessed after the farms of Sand at the valley's head (whitewashed
    // ground floors under dark logs, shutters, roofs of grey slabs).
    id: 'w328506521', name: 'the house at Sertigerstrasse 44',
    exclude: [{ x: 1885.9, z: 8874.9, r: 3 }],
    floor: 337.62, storey: 2.99, base: 336.57, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 340.61, colour: C.logs },
    parts: [
      { ring: [[1886.98, 8881.33], [1892.36, 8874.58], [1884.68, 8868.46], [1879.3, 8875.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1889.13, 349.16, 8870.73, 1888.51, 349.16, 8871.51, 1893.76, 346.5, 8874.42],
        [1893.76, 346.5, 8874.42, 1888.51, 349.16, 8871.51, 1887.14, 346.5, 8882.74],
        [1888.51, 349.16, 8871.51, 1883.13, 349.16, 8878.26, 1887.14, 346.5, 8882.74],
        [1887.14, 346.5, 8882.74, 1883.13, 349.16, 8878.26, 1882.51, 349.16, 8879.04],
        [1882.51, 349.16, 8879.04, 1883.13, 349.16, 8878.26, 1877.9, 346.5, 8875.37],
        [1877.9, 346.5, 8875.37, 1883.13, 349.16, 8878.26, 1884.52, 346.5, 8867.06],
        [1883.13, 349.16, 8878.26, 1888.51, 349.16, 8871.51, 1884.52, 346.5, 8867.06],
        [1888.51, 349.16, 8871.51, 1889.13, 349.16, 8870.73, 1884.52, 346.5, 8867.06]
      ]
    }],
    outline: [[1886.98, 8881.33], [1892.36, 8874.58], [1884.68, 8868.46], [1879.3, 8875.21]],
    balconies: [
      { on: [[1892.36, 8874.58], [1884.68, 8868.46]], s0: 0.5, s1: 9.25, floors: [340.61, 343.6], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1884.68, 8868.46], [1879.3, 8875.21]], s: 4.32, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1886.11, 8873.08, 350.06]]
  },
  {
    // A house of 1946–60 at Sertigerstrasse 42 by the Sutzi (one storey and its attic in the register) (ridge 332.6; batch
    // 4 of 11/1758/927, 91 m²). No photograph shows it (Mapillary has no views here; no web search could be made this
    // round, the search helper is gone): white render under larch boards, green shutters and a timber balcony to the
    // valley are guessed after the holiday chalets of the Sertig valley (render under larch boards or logs, shutters,
    // timber balconies to the valley).
    id: 'w328506518', name: 'the house at Sertigerstrasse 42',
    exclude: [{ x: 1893.2, z: 8746.1, r: 3 }],
    floor: 323.33, storey: 3.3, base: 322.28, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 326.63, colour: C.freshLarch },
    parts: [
      { ring: [[1886.46, 8747.05], [1893.43, 8752.94], [1899.89, 8745.29], [1892.92, 8739.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1900.59, 330.08, 8745.23, 1896.25, 332.58, 8742.22, 1893.54, 330.08, 8753.58],
        [1896.25, 332.58, 8742.22, 1889.79, 332.58, 8749.87, 1893.54, 330.08, 8753.58],
        [1893.49, 330.08, 8753.64, 1893.54, 330.08, 8753.58, 1889.47, 332.58, 8750.25],
        [1893.54, 330.08, 8753.58, 1889.79, 332.58, 8749.87, 1889.47, 332.58, 8750.25],
        [1889.47, 332.58, 8750.25, 1889.79, 332.58, 8749.87, 1885.75, 330.08, 8747.11],
        [1889.79, 332.58, 8749.87, 1896.25, 332.58, 8742.22, 1885.75, 330.08, 8747.11],
        [1885.75, 330.08, 8747.11, 1896.25, 332.58, 8742.22, 1892.86, 330.08, 8738.69],
        [1892.86, 330.08, 8738.69, 1896.25, 332.58, 8742.22, 1896.57, 332.58, 8741.83],
        [1896.25, 332.58, 8742.22, 1900.59, 330.08, 8745.23, 1896.57, 332.58, 8741.83]
      ]
    }],
    outline: [[1886.46, 8747.05], [1893.43, 8752.94], [1899.89, 8745.29], [1892.92, 8739.4]],
    balconies: [
      { on: [[1899.89, 8745.29], [1892.92, 8739.4]], s0: 0.5, s1: 8.5, floors: [326.63], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1892.92, 8739.4], [1886.46, 8747.05]], s: 5.01, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1892.64, 8747.88, 333.48]]
  },
  {
    // A small alp hut of before 1919 at Gaschurnaweg 20 high above the Gaschurnawald (one storey in the register) (ridge
    // 642.7; batch 0 of 11/1758/956, 32 m²). No photograph shows it (Mapillary has no views here; no web search could be
    // made this round, the search helper is gone): grey weathered logs over a rubble foot and a row of small windows are
    // guessed after the alp huts and stables round Davos (grey weathered logs and boards on rubble feet, small windows,
    // roofs of grey slabs).
    id: 'w328499977', name: 'the alp hut at Gaschurnaweg 20',
    exclude: [{ x: 1915.9, z: 5689, r: 3 }],
    floor: 634.8, storey: 3.3, base: 633.75, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 638.1, colour: C.greyLogs },
    winUpTo: 638.1,
    parts: [
      { ring: [[1920.61, 5688.93], [1918.77, 5685.38], [1913.72, 5687.99], [1913.96, 5688.45], [1911.24, 5689.86], [1912.71, 5692.69], [1915.48, 5691.26], [1915.61, 5691.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1919.09, 641.46, 5684.37, 1919.75, 642.69, 5687.28, 1920.42, 642.69, 5686.93],
        [1920.42, 642.69, 5686.93, 1919.75, 642.69, 5687.28, 1921.62, 641.46, 5689.25],
        [1915.27, 641.46, 5692.53, 1921.62, 641.46, 5689.25, 1915.14, 641.59, 5692.28],
        [1921.62, 641.46, 5689.25, 1919.75, 642.69, 5687.28, 1915.14, 641.59, 5692.28],
        [1919.75, 642.69, 5687.28, 1911.99, 642.69, 5691.3, 1915.14, 641.59, 5692.28],
        [1915.14, 641.59, 5692.28, 1911.99, 642.69, 5691.3, 1912.39, 641.59, 5693.7],
        [1912.39, 641.59, 5693.7, 1911.99, 642.69, 5691.3, 1911.32, 642.69, 5691.65],
        [1911.32, 642.69, 5691.65, 1911.99, 642.69, 5691.3, 1910.23, 641.68, 5689.54],
        [1910.23, 641.68, 5689.54, 1911.99, 642.69, 5691.3, 1912.95, 641.68, 5688.13],
        [1911.99, 642.69, 5691.3, 1919.75, 642.69, 5687.28, 1912.95, 641.68, 5688.13],
        [1919.75, 642.69, 5687.28, 1919.09, 641.46, 5684.37, 1912.95, 641.68, 5688.13],
        [1912.95, 641.68, 5688.13, 1919.09, 641.46, 5684.37, 1912.71, 641.46, 5687.67]
      ]
    }],
    outline: [[1920.61, 5688.93], [1918.77, 5685.38], [1913.72, 5687.99], [1913.96, 5688.45], [1911.24, 5689.86], [1912.71, 5692.69], [1915.48, 5691.26], [1915.61, 5691.52]],
    doors: [
      { on: [[1913.96, 5688.45], [1911.24, 5689.86]], s: 1.53, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1916.82, 5687.78, 643.59]]
  },
  {
    // The big barn of before 1919 at Sertigerstrasse 46.1 on the Chlein Alpa side of the Sutzi (ridge 340.5; batch 5 of
    // 11/1758/927, 128 m²). No photograph shows it (Mapillary has no views here; no web search could be made this round,
    // the search helper is gone): dark boards over a rubble foot and a hay door are guessed after the barns of the Sertig
    // valley (dark boards over a rubble foot, a hay door).
    id: 'w328506520', name: 'the barn at Sertigerstrasse 46.1',
    exclude: [{ x: 1953.1, z: 8830.3, r: 3 }],
    floor: 329.96, storey: 2.65, base: 328.91, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 332.61, colour: C.barn },
    winUpTo: 332.61,
    parts: [
      { ring: [[1961.27, 8829.78], [1950.7, 8822.6], [1944.87, 8830.55], [1955.82, 8837.99]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1959.4, 340.53, 8834.41, 1958.57, 340.53, 8833.85, 1956.09, 337.73, 8839.38],
        [1958.57, 340.53, 8833.85, 1947.81, 340.53, 8826.54, 1956.09, 337.73, 8839.38],
        [1956.09, 337.73, 8839.38, 1947.81, 340.53, 8826.54, 1943.45, 337.73, 8830.8],
        [1943.45, 337.73, 8830.8, 1947.81, 340.53, 8826.54, 1946.99, 340.53, 8825.98],
        [1946.99, 340.53, 8825.98, 1947.81, 340.53, 8826.54, 1950.46, 337.36, 8821.23],
        [1947.81, 340.53, 8826.54, 1958.57, 340.53, 8833.85, 1950.46, 337.36, 8821.23],
        [1950.46, 337.36, 8821.23, 1958.57, 340.53, 8833.85, 1962.65, 337.36, 8829.51],
        [1958.57, 340.53, 8833.85, 1959.4, 340.53, 8834.41, 1962.65, 337.36, 8829.51]
      ]
    }],
    outline: [[1961.27, 8829.78], [1950.7, 8822.6], [1944.87, 8830.55], [1955.82, 8837.99]],
    doors: [
      { on: [[1961.27, 8829.78], [1950.7, 8822.6]], s: 6.39, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1944.87, 8830.55], [1955.82, 8837.99]], s: 6.62, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut of before 1919 at Sertigerstrasse 46 beside the barn (Alphütte in the register, two storeys) (ridge
    // 338.4; batch 0 of 11/1758/926, 80 m²). No photograph shows it (Mapillary has no views here; no web search could be
    // made this round, the search helper is gone): grey weathered logs over a whitewashed rubble ground floor, two rows of
    // small windows with brown shutters are guessed after the alp huts and stables round Davos (grey weathered logs and
    // boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w1530555726', name: 'the alp hut at Sertigerstrasse 46',
    exclude: [{ x: 1960, z: 8838.5, r: 3 }],
    floor: 330.15, storey: 3.3, base: 329.1, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 333.45, colour: C.greyLogs },
    winUpTo: 336.75,
    parts: [
      { ring: [[1964.21, 8839.05], [1963.13, 8838.3], [1966.18, 8833.94], [1962.04, 8831.06], [1953.79, 8842.91], [1958.23, 8846.01], [1961.31, 8841.52], [1962.03, 8842.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1964.93, 338.44, 8831.85, 1964.36, 338.44, 8832.67, 1967.57, 337.44, 8833.69],
        [1967.57, 337.44, 8833.69, 1964.36, 338.44, 8832.67, 1964.52, 337.45, 8838.05],
        [1964.36, 338.44, 8832.67, 1956.1, 338.44, 8844.52, 1964.52, 337.45, 8838.05],
        [1962.2, 337.04, 8843.69, 1965.6, 337.04, 8838.8, 1961.48, 337.34, 8843.03],
        [1965.6, 337.04, 8838.8, 1964.52, 337.45, 8838.05, 1961.48, 337.34, 8843.03],
        [1964.52, 337.45, 8838.05, 1956.1, 338.44, 8844.52, 1961.48, 337.34, 8843.03],
        [1961.48, 337.34, 8843.03, 1956.1, 338.44, 8844.52, 1958.49, 337.33, 8847.41],
        [1958.49, 337.33, 8847.41, 1956.1, 338.44, 8844.52, 1955.53, 338.44, 8845.34],
        [1955.53, 338.44, 8845.34, 1956.1, 338.44, 8844.52, 1952.39, 336.84, 8843.16],
        [1952.39, 336.84, 8843.16, 1956.1, 338.44, 8844.52, 1961.79, 336.84, 8829.66],
        [1956.1, 338.44, 8844.52, 1964.36, 338.44, 8832.67, 1961.79, 336.84, 8829.66],
        [1964.36, 338.44, 8832.67, 1964.93, 338.44, 8831.85, 1961.79, 336.84, 8829.66]
      ]
    }],
    outline: [[1964.21, 8839.05], [1963.13, 8838.3], [1966.18, 8833.94], [1962.04, 8831.06], [1953.79, 8842.91], [1958.23, 8846.01], [1961.31, 8841.52], [1962.03, 8842.19]],
    doors: [
      { on: [[1966.18, 8833.94], [1962.04, 8831.06]], s: 2.52, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1960.9, 8836.06, 339.34]]
  },
  {
    // An old house of before 1919 at Sertigerstrasse 61 below Hinter den Eggen (Alphütte in the register, two storeys)
    // (ridge 324.8; batch 1 of 11/1758/929, 112 m²). No photograph shows it (Mapillary has no views here; no web search
    // could be made this round, the search helper is gone): a whitewashed stone ground floor under dark logs, green
    // shutters and a carved balcony to the valley are guessed after the farms of Sand at the valley's head (whitewashed
    // ground floors under dark logs, shutters, roofs of grey slabs).
    id: 'w328506509', name: 'the alp house at Sertigerstrasse 61',
    exclude: [{ x: 1959.1, z: 8585.2, r: 3 }],
    floor: 316.17, storey: 2.78, base: 315.12, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 318.95, colour: C.logs },
    parts: [
      { ring: [[1965.66, 8588.84], [1954.89, 8591.4], [1952.59, 8581.72], [1963.4, 8579.15], [1965.81, 8587.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1952.52, 324.75, 8585.75, 1953.49, 324.75, 8585.51, 1951.39, 322.75, 8580.97],
        [1951.39, 322.75, 8580.97, 1953.49, 324.75, 8585.51, 1964.11, 322.76, 8577.96],
        [1953.49, 324.75, 8585.51, 1964.43, 324.75, 8582.92, 1964.11, 322.76, 8577.96],
        [1964.11, 322.76, 8577.96, 1964.43, 324.75, 8582.92, 1965.4, 324.75, 8582.69],
        [1965.4, 324.75, 8582.69, 1964.43, 324.75, 8582.92, 1966.71, 322.57, 8587.47],
        [1966.71, 322.57, 8587.47, 1964.43, 324.75, 8582.92, 1965.81, 322.45, 8587.97],
        [1965.81, 322.45, 8587.97, 1964.43, 324.75, 8582.92, 1965.33, 322.38, 8588.24],
        [1964.43, 324.75, 8582.92, 1953.49, 324.75, 8585.51, 1965.33, 322.38, 8588.24],
        [1966.17, 321.65, 8589.75, 1965.66, 322.09, 8588.84, 1954.15, 321.65, 8592.6],
        [1965.66, 322.09, 8588.84, 1965.33, 322.38, 8588.24, 1954.15, 321.65, 8592.6],
        [1965.33, 322.38, 8588.24, 1953.49, 324.75, 8585.51, 1954.15, 321.65, 8592.6],
        [1953.49, 324.75, 8585.51, 1952.52, 324.75, 8585.75, 1954.15, 321.65, 8592.6]
      ]
    }],
    outline: [[1965.66, 8588.84], [1954.89, 8591.4], [1952.59, 8581.72], [1963.4, 8579.15], [1965.81, 8587.97]],
    balconies: [
      { on: [[1952.59, 8581.72], [1954.89, 8591.4]], s0: 0.5, s1: 9.25, floors: [318.95], depth: 1.1, rail: 'carved' },
      { on: [[1952.59, 8581.72], [1954.89, 8591.4]], s0: 2.75, s1: 5, floors: [321.73], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[1952.59, 8581.72], [1954.89, 8591.4]], s: 4.97, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1957.24, 8585.55, 325.65]]
  },
  {
    // The stable of 1946–60 at Sertigerstrasse 61.1 below Hinter den Eggen, which the survey has as a flat-topped block
    // (its ridge taken as the block's top, its eaves 1.6 m under it); the slab at the ground on its south-east, a yard, is
    // taken out and not drawn (ridge 327.4; batches 2 and 0 and 3 of 11/1758/929, 158 m²). No photograph shows it
    // (Mapillary has no views here; no web search could be made this round, the search helper is gone): a concrete foot
    // under larch boards, a row of small windows and a wide door are guessed after the barns of the Sertig valley (dark
    // boards over a rubble foot, a hay door).
    id: 'w1530555723', name: 'the stable at Sertigerstrasse 61.1',
    exclude: [{ x: 1972.4, z: 8590.8, r: 3 }, { x: 1979.1, z: 8595.4, r: 3 }],
    floor: 317.15, storey: 2.77, base: 316.1, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 319.92, colour: C.larch },
    winUpTo: 319.92,
    parts: [
      { ring: [[1970.45, 8599.54], [1980.8, 8593.79], [1974.32, 8582.11], [1963.97, 8587.85]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1970.25, 325.68, 8600.21, 1963.29, 325.68, 8587.66, 1968.9, 327.42, 8584.55],
        [1970.25, 325.68, 8600.21, 1968.9, 327.42, 8584.55, 1975.87, 327.42, 8597.1],
        [1974.52, 325.68, 8581.43, 1981.48, 325.68, 8593.99, 1975.87, 327.42, 8597.1],
        [1974.52, 325.68, 8581.43, 1975.87, 327.42, 8597.1, 1968.9, 327.42, 8584.55]
      ]
    }],
    outline: [[1970.45, 8599.54], [1980.8, 8593.79], [1974.32, 8582.11], [1963.97, 8587.85]],
    doors: [
      { on: [[1963.97, 8587.85], [1970.45, 8599.54]], s: 6.68, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // An old house of before 1919 at Sertigerstrasse 63 below Hinter den Eggen, a holiday house today (Ferienhaus in the
    // register, one storey and its attic), with OpenStreetMap's small w1530555722 on its north, which its batch holds
    // (ridge 326.4; batch 4 of 11/1758/929, 76 m²). No photograph shows it (Mapillary has no views here; no web search
    // could be made this round, the search helper is gone): a whitewashed ground floor under dark logs, green shutters and
    // a timber balcony to the valley are guessed after the farms of Sand at the valley's head (whitewashed ground floors
    // under dark logs, shutters, roofs of grey slabs).
    id: 'w328506510', name: 'the holiday house at Sertigerstrasse 63',
    exclude: [{ x: 1981.7, z: 8574.4, r: 3 }],
    floor: 319.32, storey: 2.65, base: 318.27, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1530555722'],
    timber: { from: 321.97, colour: C.logs },
    parts: [
      { ring: [[1987.37, 8570.86], [1979.75, 8572.64], [1979.15, 8570.25], [1974.63, 8571.39], [1976.51, 8578.84], [1988.62, 8575.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1988.7, 326.42, 8573.03, 1987.92, 325.41, 8569.96, 1987.97, 326.42, 8573.21],
        [1987.92, 325.41, 8569.96, 1980.3, 325.37, 8571.74, 1987.97, 326.42, 8573.21],
        [1987.97, 326.42, 8573.21, 1980.3, 325.37, 8571.74, 1975.87, 326.42, 8576.28],
        [1988.7, 326.42, 8573.03, 1987.97, 326.42, 8573.21, 1989.53, 325.46, 8576.31],
        [1987.97, 326.42, 8573.21, 1975.87, 326.42, 8576.28, 1989.53, 325.46, 8576.31],
        [1989.53, 325.46, 8576.31, 1975.87, 326.42, 8576.28, 1975.97, 325.46, 8579.75],
        [1975.97, 325.46, 8579.75, 1975.87, 326.42, 8576.28, 1975.14, 326.42, 8576.47],
        [1975.14, 326.42, 8576.47, 1975.87, 326.42, 8576.28, 1973.71, 324.58, 8570.85],
        [1975.87, 326.42, 8576.28, 1980.3, 325.37, 8571.74, 1973.71, 324.58, 8570.85],
        [1980.3, 325.37, 8571.74, 1979.69, 324.58, 8569.34, 1973.71, 324.58, 8570.85]
      ]
    }],
    outline: [[1987.37, 8570.86], [1979.75, 8572.64], [1979.15, 8570.25], [1974.63, 8571.39], [1976.51, 8578.84], [1988.62, 8575.77]],
    balconies: [
      { on: [[1974.63, 8571.39], [1976.51, 8578.84]], s0: 0.5, s1: 7, floors: [321.97], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1974.63, 8571.39], [1976.51, 8578.84]], s: 3.84, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1983.73, 8573.36, 327.32]]
  },
  {
    // The stable of 1946–60 at Sertigerstrasse 61.1 below Hinter den Eggen with its lower wing on the east (ridge 330.6;
    // batches 6 and 5 of 11/1758/929, 156 m²). No photograph shows it (Mapillary has no views here; no web search could be
    // made this round, the search helper is gone): a concrete foot under larch boards, a row of small windows and a wide
    // door are guessed after the barns of the Sertig valley (dark boards over a rubble foot, a hay door).
    id: 'w328506508', name: 'the stable at Sertigerstrasse 61.1',
    exclude: [{ x: 1985.1, z: 8588.7, r: 3 }, { x: 1990.3, z: 8591, r: 3 }],
    floor: 319.04, storey: 2.89, base: 317.99, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 321.93, colour: C.larch },
    winUpTo: 321.93,
    parts: [
      { ring: [[1985.34, 8593.82], [1983.04, 8595.01], [1981.9, 8592.84], [1979.92, 8594.17], [1976.89, 8588.3], [1982.68, 8585.3], [1983.02, 8585.93], [1989.89, 8582.42], [1993.3, 8589]], roof: 0 },
      { ring: [[1985.12, 8593.93], [1986.78, 8597.35], [1995.5, 8593.11], [1993.63, 8589.11], [1991.37, 8584.73], [1991.15, 8584.84], [1993.3, 8589], [1985.6, 8592.98], [1985.91, 8593.52]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1979.29, 328.02, 8593.49, 1979.83, 328.02, 8594.53, 1979.44, 328.06, 8593.4],
        [1979.83, 328.02, 8594.53, 1981.81, 328.63, 8593.21, 1979.44, 328.06, 8593.4],
        [1978.46, 328.05, 8591.62, 1979.44, 328.06, 8593.4, 1978.47, 328.06, 8591.58],
        [1979.44, 328.06, 8593.4, 1981.81, 328.63, 8593.21, 1978.5, 328.08, 8591.41],
        [1978.5, 328.08, 8591.41, 1981.81, 328.63, 8593.21, 1978.89, 328.39, 8589.58],
        [1978.23, 328.04, 8591.22, 1978.24, 328.05, 8591.18, 1976.63, 328.02, 8588.33],
        [1978.24, 328.05, 8591.18, 1978.28, 328.08, 8590.99, 1976.63, 328.02, 8588.33],
        [1978.28, 328.08, 8590.99, 1978.54, 328.29, 8589.76, 1976.63, 328.02, 8588.33],
        [1978.54, 328.29, 8589.76, 1978.89, 328.39, 8589.58, 1976.63, 328.02, 8588.33],
        [1976.63, 328.02, 8588.33, 1978.89, 328.39, 8589.58, 1976.55, 328.02, 8588.19],
        [1976.55, 328.02, 8588.19, 1978.89, 328.39, 8589.58, 1982.79, 329.82, 8584.97],
        [1982.79, 329.82, 8584.97, 1978.89, 328.39, 8589.58, 1983.12, 329.82, 8585.6],
        [1978.89, 328.39, 8589.58, 1981.81, 328.63, 8593.21, 1983.12, 329.82, 8585.6],
        [1989.34, 330.6, 8591.05, 1985.92, 330.6, 8584.45, 1983.12, 329.82, 8585.6],
        [1983.12, 329.82, 8585.6, 1985.92, 330.6, 8584.45, 1985.81, 330.6, 8584.22],
        [1985.81, 330.6, 8584.22, 1985.92, 330.6, 8584.45, 1990, 328.54, 8582.08],
        [1990, 328.54, 8582.08, 1985.92, 330.6, 8584.45, 1991.37, 328.54, 8584.73],
        [1985.92, 330.6, 8584.45, 1989.34, 330.6, 8591.05, 1991.37, 328.54, 8584.73],
        [1991.37, 328.54, 8584.73, 1989.34, 330.6, 8591.05, 1993.63, 328.54, 8589.11],
        [1993.63, 328.54, 8589.11, 1989.34, 330.6, 8591.05, 1989.45, 330.6, 8591.27],
        [1989.45, 330.6, 8591.27, 1989.34, 330.6, 8591.05, 1985.95, 329.59, 8593.09],
        [1989.34, 330.6, 8591.05, 1983.12, 329.82, 8585.6, 1985.95, 329.59, 8593.09],
        [1983.12, 329.82, 8585.6, 1981.81, 328.63, 8593.21, 1985.95, 329.59, 8593.09],
        [1981.81, 328.63, 8593.21, 1982.93, 328.63, 8595.35, 1985.95, 329.59, 8593.09],
        [1982.93, 328.63, 8595.35, 1986.26, 329.59, 8593.62, 1985.95, 329.59, 8593.09],
        [1978.47, 328.06, 8591.58, 1979.44, 328.06, 8593.4, 1978.5, 328.08, 8591.41]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1985.12, 328.14, 8593.93, 1986.78, 327.57, 8597.35, 1985.34, 328.14, 8593.82],
        [1985.34, 328.14, 8593.82, 1986.78, 327.57, 8597.35, 1985.91, 328.14, 8593.52],
        [1986.78, 327.57, 8597.35, 1995.5, 327.57, 8593.11, 1985.91, 328.14, 8593.52],
        [1985.6, 328.24, 8592.98, 1985.91, 328.14, 8593.52, 1993.3, 328.27, 8589],
        [1985.91, 328.14, 8593.52, 1995.5, 327.57, 8593.11, 1993.3, 328.27, 8589],
        [1991.15, 328.97, 8584.84, 1991.26, 328.93, 8585.06, 1991.37, 328.97, 8584.73],
        [1991.26, 328.93, 8585.06, 1993.3, 328.27, 8589, 1991.37, 328.97, 8584.73],
        [1991.37, 328.97, 8584.73, 1993.3, 328.27, 8589, 1993.63, 328.23, 8589.11],
        [1993.3, 328.27, 8589, 1995.5, 327.57, 8593.11, 1993.63, 328.23, 8589.11]
      ]
    }],
    steps: [
      [1993.3, 328.65, 8589, 1989.34, 330.6, 8591.05, 1993.3, 327.83, 8589],
      [1993.3, 327.83, 8589, 1989.34, 330.6, 8591.05, 1985.6, 327.8, 8592.98],
      [1989.34, 330.6, 8591.05, 1985.6, 329.52, 8592.98, 1985.6, 327.8, 8592.98],
      [1985.6, 329.52, 8592.98, 1985.91, 329.53, 8593.52, 1985.6, 327.8, 8592.98],
      [1985.6, 327.8, 8592.98, 1985.91, 329.53, 8593.52, 1985.91, 327.71, 8593.52]
    ],
    outline: [[1991.15, 8584.84], [1989.89, 8582.42], [1983.02, 8585.93], [1982.68, 8585.3], [1976.89, 8588.3], [1979.92, 8594.17], [1981.9, 8592.84], [1983.04, 8595.01], [1985.12, 8593.93], [1986.78, 8597.35], [1995.5, 8593.11], [1993.63, 8589.11], [1991.37, 8584.73]],
    doors: [
      { on: [[1976.89, 8588.3], [1979.92, 8594.17]], s: 3.3, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A holiday house of 1919–45 at Sertigerstrasse 65 below Hinter den Eggen (Ferienhaus in the register, two storeys)
    // (ridge 323.5; batch 0 of 11/1758/928, 98 m²). No photograph shows it (Mapillary has no views here; no web search
    // could be made this round, the search helper is gone): cream render under a storey of dark logs, brown shutters and a
    // timber balcony to the valley are guessed after the holiday chalets of the Sertig valley (render under larch boards
    // or logs, shutters, timber balconies to the valley).
    id: 'w328506507', name: 'the holiday house at Sertigerstrasse 65',
    exclude: [{ x: 1998.5, z: 8633, r: 3 }],
    floor: 314.11, storey: 2.65, base: 313.06, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 319.41, colour: C.logs },
    parts: [
      { ring: [[1996.55, 8640.11], [2005.67, 8631.96], [2000.3, 8625.96], [1991.18, 8634.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1993.82, 323.48, 8637.06, 2002.94, 323.48, 8628.91, 2000.38, 322.15, 8624.55],
        [2000.38, 322.15, 8624.55, 2002.94, 323.48, 8628.91, 2003.69, 323.48, 8628.25],
        [2003.69, 323.48, 8628.25, 2002.94, 323.48, 8628.91, 2007.08, 322.15, 8632.04],
        [2002.94, 323.48, 8628.91, 1993.82, 323.48, 8637.06, 2007.08, 322.15, 8632.04],
        [2007.08, 322.15, 8632.04, 1993.82, 323.48, 8637.06, 1996.47, 322.15, 8641.52],
        [1996.47, 322.15, 8641.52, 1993.82, 323.48, 8637.06, 1993.08, 323.48, 8637.73],
        [1993.08, 323.48, 8637.73, 1993.82, 323.48, 8637.06, 1989.77, 322.15, 8634.03],
        [1993.82, 323.48, 8637.06, 2000.38, 322.15, 8624.55, 1989.77, 322.15, 8634.03]
      ]
    }],
    outline: [[1996.55, 8640.11], [2005.67, 8631.96], [2000.3, 8625.96], [1991.18, 8634.11]],
    balconies: [
      { on: [[1991.18, 8634.11], [1996.55, 8640.11]], s0: 0.5, s1: 7.5, floors: [316.76, 319.41], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1991.18, 8634.11], [1996.55, 8640.11]], s: 4.03, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1999.38, 8630.9, 324.38]]
  },
  {
    // A small barn of before 1919 at Sertigerstrasse 46.2 above the Sutzi (ridge 338.1; batch 1 of 11/1758/926, 45 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round, the search helper is
    // gone): grey weathered boards over a rubble foot and a hay door are guessed after the alp huts and stables round
    // Davos (grey weathered logs and boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w328506628', name: 'the barn at Sertigerstrasse 46.2',
    exclude: [{ x: 2011.7, z: 8861.8, r: 3 }],
    floor: 331.35, storey: 2.72, base: 330.3, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 334.07, colour: C.greyLogs },
    winUpTo: 334.07,
    parts: [
      { ring: [[2011.66, 8866.61], [2016.37, 8861.79], [2011.59, 8857.12], [2006.88, 8861.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2013.76, 338.06, 8859.24, 2009.05, 338.06, 8864.06, 2011.66, 337.03, 8867.32],
        [2011.66, 337.03, 8867.32, 2009.05, 338.06, 8864.06, 2008.7, 338.06, 8864.41],
        [2008.7, 338.06, 8864.41, 2009.05, 338.06, 8864.06, 2006.17, 337.1, 8861.95],
        [2006.17, 337.1, 8861.95, 2009.05, 338.06, 8864.06, 2011.58, 337.1, 8856.41],
        [2009.05, 338.06, 8864.06, 2013.76, 338.06, 8859.24, 2011.58, 337.1, 8856.41],
        [2011.58, 337.1, 8856.41, 2013.76, 338.06, 8859.24, 2014.11, 338.06, 8858.88],
        [2014.11, 338.06, 8858.88, 2013.76, 338.06, 8859.24, 2017.07, 337.03, 8861.78],
        [2013.76, 338.06, 8859.24, 2011.66, 337.03, 8867.32, 2017.07, 337.03, 8861.78]
      ]
    }],
    outline: [[2011.66, 8866.61], [2016.37, 8861.79], [2011.59, 8857.12], [2006.88, 8861.94]],
    doors: [
      { on: [[2011.59, 8857.12], [2006.88, 8861.94]], s: 3.37, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[2011.66, 8866.61], [2016.37, 8861.79]], s: 3.37, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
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
  doerfli: [1725, 315, 7690, 1680, 307, 7720],
  sand: [1760, 306, 8235, 1795, 305, 8275],
  sandWest: [1745, 306, 8205, 1712, 306, 8255],
  eggen: [1945, 318, 8625, 1978, 323, 8592],
  sutzi: [1820, 329, 8700, 1860, 331, 8750],
  chleinAlpa: [1990, 333, 8800, 1960, 338, 8838]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
