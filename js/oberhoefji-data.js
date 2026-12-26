// The buildings round Davos Dorf's east and north-east that the town's rounds left generic (js/oberhoefji.js): the old
// houses of flats, the Walser house and its stable, the new chalet and its garage of Oberhöfji on the slope above Dorf, the
// family houses and the shed of the Baslerstrasse, the houses and the Restaurant Chalet Velo by the Flüelastrasse at the
// mouth of the Flüela valley, the six big barns in the meadows along the Flüelapassstrasse, Chalet Macun and the house
// Mady north of the lake, and the chalets, the Walser houses, Haus Surlej, Haus Colonia and the stables along the
// Höhwaldstrasse above the lake: forty-two buildings by hand in one module (four more of OpenStreetMap's footprints are
// halves, wings or ends of a house built with it, and one more is a house's garage), each its surveyed volumes, its roofs
// and its look, grouped by hamlet. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has street views of 2015–2026 along the Flüelastrasse only (the Chalet Velo's huts, the beige
// house at 24.1, the hedge before 25); none of Oberhöfji, the Baslerstrasse's upper houses, the Flüelapassstrasse's farm
// tracks, the Totalpbach, Ob dem Seeweg or the Höhwaldstrasse. Web searches for the named houses (Chalet Macun, Mady, Haus
// Surlej, Haus Colonia, Heuel, the Restaurant Chalet Velo, the Flüelapassstrasse's address) found Haus Surlej with its name
// on the wall and the Chalet Velo's huts; the rest found other chalets, rooms inside or the Flüela pass. The quarter's
// style: chalets of white or cream render under upper storeys of dark logs or larch and low dark roofs, old Walser houses (a
// rendered stone ground floor under dark logs), stables and barns of dark boards on rubble feet. The buildings no
// photograph shows are built in that style, and each one's note says what is guessed.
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
  concrete: [0.3, 0.29, 0.27]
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
    // The holiday chalet Macun (two storeys) on Ob dem Seeweg north of the lake under a dark saddle roof (batch 1 of
    // 11/1759/1041). No photograph shows it (Mapillary has no views of the Totalpbach or Ob dem Seeweg; the web search
    // found other chalets): white render under a storey of dark logs, green shutters and a timber balcony to the lake are
    // guessed.
    id: 'w117138564', name: 'Chalet Macun (Ob dem Seeweg 1)',
    exclude: [{ x: 1739.7, z: -3488.8, r: 3 }],
    floor: 16.59, storey: 2.94, base: 15.54, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 22.47, colour: C.logs },
    parts: [
      { ring: [[1746.22, -3484.86], [1745.3, -3493.91], [1733.13, -3492.68], [1734.05, -3483.63]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1739, 27.78, -3493.27, 1739.92, 27.78, -3484.22, 1747.04, 25.53, -3484.19],
        [1747.04, 25.53, -3484.19, 1739.92, 27.78, -3484.22, 1740, 27.78, -3483.47],
        [1740, 27.78, -3483.47, 1739.92, 27.78, -3484.22, 1733.38, 25.62, -3482.81],
        [1739.92, 27.78, -3484.22, 1739, 27.78, -3493.27, 1733.38, 25.62, -3482.81],
        [1733.38, 25.62, -3482.81, 1739, 27.78, -3493.27, 1732.31, 25.62, -3493.35],
        [1732.31, 25.62, -3493.35, 1739, 27.78, -3493.27, 1738.93, 27.78, -3494.02],
        [1738.93, 27.78, -3494.02, 1739, 27.78, -3493.27, 1745.97, 25.53, -3494.73],
        [1739, 27.78, -3493.27, 1747.04, 25.53, -3484.19, 1745.97, 25.53, -3494.73]
      ]
    }],
    outline: [[1746.22, -3484.86], [1745.3, -3493.91], [1733.13, -3492.68], [1734.05, -3483.63]],
    balconies: [
      { on: [[1733.13, -3492.68], [1734.05, -3483.63]], s0: 0.5, s1: 8.5, floors: [19.53, 22.47], depth: 1.3, rail: 'carved' },
      { on: [[1734.05, -3483.63], [1746.22, -3484.86]], s0: 0.5, s1: 11.5, floors: [19.53, 22.47], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[1745.3, -3493.91], [1733.13, -3492.68]], s: 6.12, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1740.52, -3487.25, 28.68]]
  },
  {
    // The house Mady (three storeys) by the Totalpbach under a dark saddle roof (batch 8 of 11/1759/1041) with a
    // flat-roofed wing on its south (batch 3, top 21.5), which OpenStreetMap draws apart as w1528079724: its walls are the
    // house's. No photograph shows it (Mapillary has no views of the Totalpbach or Ob dem Seeweg; the web search found
    // other chalets): cream render, brown shutters, larch on its top storey, timber balconies to the lake and a terrace on
    // the wing are guessed.
    id: 'w117138637', name: 'Mady (Totalpbachstrasse 5)',
    exclude: [{ x: 1745.8, z: -3449.4, r: 3 }, { x: 1750.3, z: -3456, r: 3 }],
    floor: 14.41, storey: 3.14, base: 13.36, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1528079724'],
    timber: { from: 20.69, colour: C.larch },
    parts: [
      { ring: [[1741.55, -3443.52], [1752.03, -3445.67], [1750.08, -3455.24], [1739.59, -3453.09]], roof: 0 },
      { ring: [[1753.56, -3461.91], [1754.93, -3455.23], [1754.16, -3455.07], [1755, -3450.94], [1751.12, -3450.15], [1750.08, -3455.24], [1746.78, -3454.56], [1745.61, -3460.28]], top: 21.49, railing: [0.13, 0.068, 0.036] }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1746.81, 27.25, -3444.6, 1744.86, 27.25, -3454.17, 1740.38, 23.38, -3441.76],
        [1740.38, 23.38, -3441.76, 1744.86, 27.25, -3454.17, 1737.82, 23.38, -3454.26],
        [1737.82, 23.38, -3454.26, 1744.86, 27.25, -3454.17, 1744.56, 27.25, -3455.64],
        [1744.56, 27.25, -3455.64, 1744.86, 27.25, -3454.17, 1751.25, 23.32, -3457.01],
        [1744.86, 27.25, -3454.17, 1746.81, 27.25, -3444.6, 1751.25, 23.32, -3457.01],
        [1751.25, 23.32, -3457.01, 1746.81, 27.25, -3444.6, 1753.8, 23.32, -3444.5],
        [1753.8, 23.32, -3444.5, 1746.81, 27.25, -3444.6, 1747.11, 27.25, -3443.13],
        [1746.81, 27.25, -3444.6, 1740.38, 23.38, -3441.76, 1747.11, 27.25, -3443.13]
      ]
    }],
    outline: [[1741.55, -3443.52], [1752.03, -3445.67], [1751.12, -3450.15], [1755, -3450.94], [1754.16, -3455.07], [1754.93, -3455.23], [1753.56, -3461.91], [1745.61, -3460.28], [1746.78, -3454.56], [1739.59, -3453.09]],
    balconies: [
      { on: [[1741.55, -3443.52], [1752.03, -3445.67]], s0: 0.5, s1: 10, floors: [17.55, 20.69], depth: 1.3, rail: 'timber' },
      { on: [[1741.55, -3443.52], [1752.03, -3445.67]], s0: 3.75, s1: 7, floors: [23.83], depth: 1.3, rail: 'timber' },
      { on: [[1739.59, -3453.09], [1741.55, -3443.52]], s0: 0.5, s1: 9.25, floors: [17.55, 20.69], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1754.93, -3455.23], [1753.56, -3461.91]], s: 3.41, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1744.57, -3451.08, 28.15]]
  },
  {
    // A house of two storeys on the slope above the Flüelastrasse under a dark saddle roof (batch 4 of 11/1759/1025).
    // Mapillary's street views from the road below (2015–2026) show only the hedge and the trees before it (the white
    // house at the left edge of the winter view of 2015 is its neighbour west, w127047382, by its bearing). White render,
    // brown shutters, a larch top storey and a timber balcony are guessed, in the look of its neighbours.
    id: 'w127047364', name: 'the house at Flüelastrasse 25',
    exclude: [{ x: 1747.9, z: -1778.6, r: 3 }],
    floor: 15.61, storey: 2.7, base: 14.56, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 21.01, colour: C.larch },
    parts: [
      { ring: [[1754.26, -1774.75], [1754.87, -1780.98], [1741.51, -1782.29], [1740.9, -1776.06]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1740.35, 23.97, -1775.61, 1741.2, 26.07, -1779.15, 1740.7, 26.07, -1779.2],
        [1740.7, 26.07, -1779.2, 1741.2, 26.07, -1779.15, 1741.06, 23.74, -1782.83],
        [1741.06, 23.74, -1782.83, 1741.2, 26.07, -1779.15, 1755.42, 23.74, -1781.43],
        [1741.2, 26.07, -1779.15, 1754.56, 26.07, -1777.84, 1755.42, 23.74, -1781.43],
        [1755.42, 23.74, -1781.43, 1754.56, 26.07, -1777.84, 1755.06, 26.07, -1777.79],
        [1755.06, 26.07, -1777.79, 1754.56, 26.07, -1777.84, 1754.71, 23.97, -1774.2],
        [1754.56, 26.07, -1777.84, 1741.2, 26.07, -1779.15, 1754.71, 23.97, -1774.2],
        [1741.2, 26.07, -1779.15, 1740.35, 23.97, -1775.61, 1754.71, 23.97, -1774.2]
      ]
    }],
    outline: [[1754.26, -1774.75], [1754.87, -1780.98], [1741.51, -1782.29], [1740.9, -1776.06]],
    balconies: [
      { on: [[1740.9, -1776.06], [1754.26, -1774.75]], s0: 0.5, s1: 12.75, floors: [18.31, 21.01], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1740.9, -1776.06], [1754.26, -1774.75]], s: 6.71, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1745.64, -1777.81, 26.97]]
  },
  {
    // A family house of 2018 (two storeys) in Oberhöfji under two crossing dark saddle roofs (batches 5 and 4 of
    // 11/1759/1024). No photograph shows it (Mapillary has no street views of Oberhöfji, and the web search for its houses
    // found none of them): broken white render under an upper storey of fresh larch, dark frames, balconies of larch
    // boards and a gneiss plinth are guessed, in the look of the new chalets of Davos.
    id: 'w127047412', name: 'the house at Oberhöfji 4',
    exclude: [{ x: 1760.7, z: -1667.9, r: 3 }, { x: 1760.1, z: -1668, r: 3 }],
    floor: 19.73, storey: 2.93, base: 18.68, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 25.59, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[1754.8, -1659.83], [1763.9, -1659.06], [1764.25, -1663.2], [1768.43, -1662.85], [1769.18, -1671.72], [1765, -1672.07], [1765.34, -1676.14], [1756.25, -1676.91], [1755.9, -1672.84], [1753.96, -1673.01], [1751.96, -1668.89], [1753.22, -1664.14], [1755.15, -1663.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1760.09, 31.16, -1668.21, 1768.82, 31.16, -1667.47, 1764.94, 28.93, -1672.08],
        [1764.94, 28.93, -1672.08, 1768.82, 31.16, -1667.47, 1765, 28.9, -1672.13],
        [1765.08, 28.4, -1673.07, 1765, 28.9, -1672.13, 1770.26, 28.4, -1672.63],
        [1765, 28.9, -1672.13, 1768.82, 31.16, -1667.47, 1770.26, 28.4, -1672.63],
        [1770.26, 28.4, -1672.63, 1768.82, 31.16, -1667.47, 1769.82, 31.16, -1667.39],
        [1769.82, 31.16, -1667.39, 1768.82, 31.16, -1667.47, 1769.34, 28.4, -1661.77],
        [1764.16, 28.4, -1662.21, 1769.34, 28.4, -1661.77, 1764.25, 28.89, -1663.21],
        [1764.25, 28.89, -1663.21, 1769.34, 28.4, -1661.77, 1764.25, 28.9, -1663.22],
        [1769.34, 28.4, -1661.77, 1768.82, 31.16, -1667.47, 1764.25, 28.9, -1663.22],
        [1768.82, 31.16, -1667.47, 1760.09, 31.16, -1668.21, 1764.25, 28.9, -1663.22],
        [1755.91, 28.9, -1672.9, 1751.97, 31.16, -1668.9, 1755.96, 28.93, -1672.84],
        [1755.96, 28.93, -1672.84, 1751.97, 31.16, -1668.9, 1760.09, 31.16, -1668.21],
        [1760.09, 31.16, -1668.21, 1751.97, 31.16, -1668.9, 1755.15, 28.9, -1663.99],
        [1755.07, 28.4, -1662.98, 1755.15, 28.89, -1663.97, 1752.44, 28.4, -1663.2],
        [1755.15, 28.89, -1663.97, 1755.15, 28.9, -1663.99, 1752.44, 28.4, -1663.2],
        [1755.15, 28.9, -1663.99, 1751.97, 31.16, -1668.9, 1752.44, 28.4, -1663.2],
        [1752.44, 28.4, -1663.2, 1751.97, 31.16, -1668.9, 1750.9, 31.16, -1668.99],
        [1750.9, 31.16, -1668.99, 1751.97, 31.16, -1668.9, 1753.36, 28.4, -1674.06],
        [1751.97, 31.16, -1668.9, 1755.91, 28.9, -1672.9, 1753.36, 28.4, -1674.06],
        [1755.91, 28.9, -1672.9, 1755.99, 28.4, -1673.84, 1753.36, 28.4, -1674.06],
        [1760.09, 31.22, -1668.21, 1760.79, 31.22, -1676.52, 1755.96, 28.98, -1672.84],
        [1754.91, 28.46, -1672.93, 1755.9, 28.95, -1672.84, 1755.34, 28.46, -1677.99],
        [1755.9, 28.95, -1672.84, 1755.96, 28.98, -1672.84, 1755.34, 28.46, -1677.99],
        [1755.96, 28.98, -1672.84, 1760.79, 31.22, -1676.52, 1755.34, 28.46, -1677.99],
        [1755.34, 28.46, -1677.99, 1760.79, 31.22, -1676.52, 1760.88, 31.22, -1677.52],
        [1760.88, 31.22, -1677.52, 1760.79, 31.22, -1676.52, 1766.42, 28.46, -1677.05],
        [1765.99, 28.46, -1671.99, 1766.42, 28.46, -1677.05, 1765, 28.95, -1672.07],
        [1765, 28.95, -1672.07, 1766.42, 28.46, -1677.05, 1764.94, 28.98, -1672.08],
        [1766.42, 28.46, -1677.05, 1760.79, 31.22, -1676.52, 1764.94, 28.98, -1672.08],
        [1760.79, 31.22, -1676.52, 1760.09, 31.22, -1668.21, 1764.94, 28.98, -1672.08],
        [1759.27, 31.22, -1658.45, 1759.35, 31.22, -1659.45, 1753.72, 28.46, -1658.92],
        [1754.16, 28.46, -1664.06, 1753.72, 28.46, -1658.92, 1755.14, 28.95, -1663.98],
        [1753.72, 28.46, -1658.92, 1759.35, 31.22, -1659.45, 1755.14, 28.95, -1663.98],
        [1755.14, 28.95, -1663.98, 1759.35, 31.22, -1659.45, 1755.15, 28.95, -1663.99],
        [1755.15, 28.95, -1663.99, 1759.35, 31.22, -1659.45, 1760.09, 31.22, -1668.21],
        [1760.09, 31.22, -1668.21, 1759.35, 31.22, -1659.45, 1764.25, 28.95, -1663.22],
        [1764.25, 28.95, -1663.22, 1759.35, 31.22, -1659.45, 1764.26, 28.95, -1663.2],
        [1765.24, 28.46, -1663.12, 1764.26, 28.95, -1663.2, 1764.81, 28.46, -1657.98],
        [1764.26, 28.95, -1663.2, 1759.35, 31.22, -1659.45, 1764.81, 28.46, -1657.98],
        [1759.35, 31.22, -1659.45, 1759.27, 31.22, -1658.45, 1764.81, 28.46, -1657.98]
      ]
    }],
    outline: [[1754.8, -1659.83], [1763.9, -1659.06], [1764.25, -1663.2], [1768.43, -1662.85], [1769.18, -1671.72], [1765, -1672.07], [1765.34, -1676.14], [1756.25, -1676.91], [1755.9, -1672.84], [1753.96, -1673.01], [1751.96, -1668.89], [1753.22, -1664.14], [1755.15, -1663.97]],
    balconies: [
      { on: [[1754.8, -1659.83], [1763.9, -1659.06]], s0: 0.5, s1: 8.5, floors: [22.66, 25.59], depth: 1.6, rail: 'timberLight' },
      { on: [[1764.25, -1663.2], [1768.43, -1662.85]], s0: 0.5, s1: 3.5, floors: [22.66, 25.59], depth: 1.6, rail: 'timberLight' }
    ],
    doors: [
      { on: [[1765, -1672.07], [1765.34, -1676.14]], s: 2.04, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ],
    chimneys: [[1759.42, -1670.92, 32.12]]
  },
  {
    // A family house of 1958 (two storeys) on the slope above the Baslerstrasse under a dark saddle roof (batch 1 of
    // 11/1759/1025). No photograph shows it (Mapillary's views of the Baslerstrasse end below it, and the web search found
    // other houses): white render, green shutters, larch on its top storey and a timber balcony are guessed.
    id: 'w127047358', name: 'the house at Baslerstrasse 4',
    exclude: [{ x: 1761.2, z: -1823.7, r: 3 }],
    floor: 30.88, storey: 2.83, base: 29.83, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 36.54, colour: C.larch },
    parts: [
      { ring: [[1767.21, -1825.5], [1756.94, -1829.42], [1754.15, -1822.14], [1764.42, -1818.22]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1769.19, 39.83, -1824.99, 1769.46, 39.38, -1825.71, 1767.29, 39.83, -1825.71],
        [1769.46, 39.38, -1825.71, 1756.36, 39.38, -1830.71, 1767.29, 39.83, -1825.71],
        [1756.36, 39.38, -1830.71, 1756.02, 41.48, -1827.02, 1767.29, 39.83, -1825.71],
        [1767.29, 39.83, -1825.71, 1756.02, 41.48, -1827.02, 1767.21, 39.97, -1825.5],
        [1767.21, 39.97, -1825.5, 1756.02, 41.48, -1827.02, 1766.29, 41.48, -1823.09],
        [1766.29, 41.48, -1823.09, 1756.02, 41.48, -1827.02, 1764.42, 39.72, -1818.22],
        [1766.27, 39.67, -1817.36, 1764.37, 39.67, -1818.09, 1765.97, 39.38, -1816.56],
        [1765.97, 39.38, -1816.56, 1764.37, 39.67, -1818.09, 1752.86, 39.38, -1821.57],
        [1764.37, 39.67, -1818.09, 1764.42, 39.72, -1818.22, 1752.86, 39.38, -1821.57],
        [1764.42, 39.72, -1818.22, 1756.02, 41.48, -1827.02, 1752.86, 39.38, -1821.57],
        [1752.86, 39.38, -1821.57, 1756.02, 41.48, -1827.02, 1755.08, 41.48, -1827.38],
        [1756.02, 41.48, -1827.02, 1756.36, 39.38, -1830.71, 1755.08, 41.48, -1827.38]
      ]
    }],
    outline: [[1767.21, -1825.5], [1756.94, -1829.42], [1754.15, -1822.14], [1764.42, -1818.22]],
    balconies: [
      { on: [[1754.15, -1822.14], [1764.42, -1818.22]], s0: 0.5, s1: 10.25, floors: [33.71, 36.54], depth: 1.3, rail: 'timber' },
      { on: [[1764.42, -1818.22], [1767.21, -1825.5]], s0: 0.5, s1: 7.25, floors: [36.54], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1767.21, -1825.5], [1756.94, -1829.42]], s: 5.5, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1762.69, -1825.43, 42.38]]
  },
  {
    // An old family house of 1900 (two storeys) in Oberhöfji under a grey saddle roof (batch 6 of 11/1759/1024), its
    // stable beside it: a Walser house. No photograph shows it (Mapillary has no street views of Oberhöfji, and the web
    // search for its houses found none of them): a rendered stone ground floor under a storey of dark logs, green shutters
    // and a timber balcony are guessed.
    id: 'w127047386', name: 'the house at Oberhöfji 2',
    exclude: [{ x: 1763.7, z: -1694.3, r: 3 }],
    floor: 19.11, storey: 2.65, base: 18.06, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 24.41, colour: C.logs },
    parts: [
      { ring: [[1758.52, -1690.5], [1759.48, -1699.03], [1768.79, -1697.97], [1767.83, -1689.45]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1757.41, 26.9, -1689.62, 1758.98, 28.85, -1694.54, 1757.98, 28.85, -1694.65],
        [1757.98, 28.85, -1694.65, 1758.98, 28.85, -1694.54, 1758.6, 26.75, -1700.13],
        [1758.6, 26.75, -1700.13, 1758.98, 28.85, -1694.54, 1769.9, 26.75, -1698.86],
        [1758.98, 28.85, -1694.54, 1768.29, 28.85, -1693.48, 1769.9, 26.75, -1698.86],
        [1769.9, 26.75, -1698.86, 1768.29, 28.85, -1693.48, 1769.28, 28.85, -1693.37],
        [1769.28, 28.85, -1693.37, 1768.29, 28.85, -1693.48, 1768.71, 26.9, -1688.34],
        [1768.29, 28.85, -1693.48, 1758.98, 28.85, -1694.54, 1768.71, 26.9, -1688.34],
        [1758.98, 28.85, -1694.54, 1757.41, 26.9, -1689.62, 1768.71, 26.9, -1688.34]
      ]
    }],
    outline: [[1758.52, -1690.5], [1759.48, -1699.03], [1768.79, -1697.97], [1767.83, -1689.45]],
    balconies: [
      { on: [[1758.52, -1690.5], [1767.83, -1689.45]], s0: 0.5, s1: 8.75, floors: [21.76, 24.41], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1767.83, -1689.45], [1768.79, -1697.97]], s: 4.29, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1761.83, -1693.31, 29.75]]
  },
  {
    // A double garage of 2018 beside Oberhöfji 4 under a dark saddle roof (batch 8 of 11/1759/1024). No photograph shows
    // it (Mapillary has no street views of Oberhöfji, and the web search for its houses found none of them): white render
    // with a larch gable and two garage doors are guessed, in the house's look.
    id: 'w1526297388', name: 'the double garage at Oberhöfji 4.1',
    exclude: [{ x: 1767.9, z: -1654.7, r: 3 }],
    floor: 19.76, storey: 3.05, base: 18.71, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    timber: { from: 26.16, colour: C.freshLarch },
    winUpTo: 22.81,
    parts: [
      { ring: [[1771.36, -1650.84], [1772.74, -1656.56], [1764.4, -1658.57], [1763.02, -1652.85]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1768.7, 27.27, -1658.3, 1768.52, 27.27, -1657.58, 1773.64, 26.04, -1657.11],
        [1773.64, 26.04, -1657.11, 1768.52, 27.27, -1657.58, 1771.92, 26.04, -1649.94],
        [1768.52, 27.27, -1657.58, 1767.15, 27.27, -1651.86, 1771.92, 26.04, -1649.94],
        [1771.92, 26.04, -1649.94, 1767.15, 27.27, -1651.86, 1766.97, 27.27, -1651.13],
        [1766.97, 27.27, -1651.13, 1767.15, 27.27, -1651.86, 1762.12, 26.04, -1652.3],
        [1763.75, 26.04, -1659.08, 1762.12, 26.04, -1652.3, 1763.9, 26.08, -1659.06],
        [1762.12, 26.04, -1652.3, 1767.15, 27.27, -1651.86, 1763.9, 26.08, -1659.06],
        [1767.15, 27.27, -1651.86, 1768.52, 27.27, -1657.58, 1763.9, 26.08, -1659.06],
        [1768.52, 27.27, -1657.58, 1768.7, 27.27, -1658.3, 1763.9, 26.08, -1659.06],
        [1768.7, 27.27, -1658.3, 1763.93, 26.06, -1659.45, 1763.9, 26.08, -1659.06]
      ]
    }],
    outline: [[1771.36, -1650.84], [1772.74, -1656.56], [1764.4, -1658.57], [1763.02, -1652.85]],
    doors: [
      { on: [[1772.74, -1656.56], [1764.4, -1658.57]], s: 2.14, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[1772.74, -1656.56], [1764.4, -1658.57]], s: 6.43, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // A family house of 1958 (two storeys over a tall basement) on the slope above the Baslerstrasse under a dark saddle
    // roof (batch 5 of 11/1759/1025). No photograph shows it (Mapillary's views of the Baslerstrasse end below it, and the
    // web search found other houses): cream render, brown shutters, a top storey of dark logs and timber balconies are
    // guessed.
    id: 'w1526297377', name: 'the house at Baslerstrasse 4a',
    exclude: [{ x: 1770.6, z: -1820.1, r: 3 }],
    floor: 31.96, storey: 2.67, base: 30.91, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 39.97, colour: C.logs },
    parts: [
      { ring: [[1773.95, -1814.43], [1764.37, -1818.09], [1767.29, -1825.71], [1776.87, -1822.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1765.26, 45.48, -1823.2, 1766.19, 45.48, -1822.84, 1766.71, 42.51, -1827.01],
        [1766.71, 42.51, -1827.01, 1766.19, 45.48, -1822.84, 1778.16, 42.51, -1822.63],
        [1766.19, 45.48, -1822.84, 1775.77, 45.48, -1819.18, 1778.16, 42.51, -1822.63],
        [1778.16, 42.51, -1822.63, 1775.77, 45.48, -1819.18, 1776.7, 45.48, -1818.83],
        [1776.7, 45.48, -1818.83, 1775.77, 45.48, -1819.18, 1774.53, 42.51, -1813.13],
        [1775.77, 45.48, -1819.18, 1766.19, 45.48, -1822.84, 1774.53, 42.51, -1813.13],
        [1774.53, 42.51, -1813.13, 1766.19, 45.48, -1822.84, 1763.08, 42.51, -1817.51],
        [1766.19, 45.48, -1822.84, 1765.26, 45.48, -1823.2, 1763.08, 42.51, -1817.51]
      ]
    }],
    outline: [[1773.95, -1814.43], [1764.37, -1818.09], [1767.29, -1825.71], [1776.87, -1822.05]],
    balconies: [
      { on: [[1764.37, -1818.09], [1773.95, -1814.43]], s0: 0.5, s1: 7, floors: [34.63], depth: 1.3, rail: 'carved' },
      { on: [[1764.37, -1818.09], [1773.95, -1814.43]], s0: 0.5, s1: 9.75, floors: [37.3, 39.97], depth: 1.3, rail: 'carved' },
      { on: [[1773.95, -1814.43], [1776.87, -1822.05]], s0: 0.5, s1: 7.5, floors: [37.3, 39.97], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[1776.87, -1822.05], [1767.29, -1825.71]], s: 5.13, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1768.94, -1820.83, 46.38]]
  },
  {
    // An old stable of 1900 beside Oberhöfji 2 under a grey saddle roof (batch 11 of 11/1759/1024). No photograph shows it
    // (Mapillary has no street views of Oberhöfji, and the web search for its houses found none of them): dark boards over
    // a rendered stable floor, a row of small windows and its hay door are guessed. OpenStreetMap draws its south-east end
    // apart as w1526297385: its walls are the stable's.
    id: 'w1526297386', name: 'the stable at Oberhöfji 2.1',
    exclude: [{ x: 1771.6, z: -1693.7, r: 3 }],
    floor: 19.59, storey: 3.15, base: 18.54, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1526297385'],
    timber: { from: 22.74, colour: C.barn },
    winUpTo: 22.74,
    parts: [
      { ring: [[1766.61, -1698.37], [1770.49, -1697.96], [1770.62, -1699.1], [1775.91, -1698.5], [1775.58, -1695.56], [1777.68, -1695.23], [1776.9, -1688.38], [1765.63, -1689.65]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1778.03, 28.79, -1691.72, 1777.29, 28.79, -1691.81, 1777.56, 26.46, -1687.55],
        [1764.89, 26.9, -1689.78, 1764.8, 26.46, -1688.99, 1765.63, 26.9, -1689.7],
        [1765.63, 26.9, -1689.7, 1764.8, 26.46, -1688.99, 1767.83, 26.91, -1689.45],
        [1764.8, 26.46, -1688.99, 1777.56, 26.46, -1687.55, 1767.83, 26.91, -1689.45],
        [1777.56, 26.46, -1687.55, 1777.29, 28.79, -1691.81, 1767.83, 26.91, -1689.45],
        [1767.83, 26.91, -1689.45, 1777.29, 28.79, -1691.81, 1768.22, 28.79, -1692.83],
        [1768.22, 28.79, -1692.83, 1777.29, 28.79, -1691.81, 1768.27, 28.61, -1693.28],
        [1765.85, 26.77, -1698.31, 1766.59, 26.77, -1698.22, 1765.95, 26.42, -1699.2],
        [1766.59, 26.77, -1698.22, 1768.79, 26.77, -1697.97, 1765.95, 26.42, -1699.2],
        [1765.95, 26.42, -1699.2, 1768.79, 26.77, -1697.97, 1769.83, 26.41, -1698.78],
        [1769.96, 25.96, -1699.93, 1769.83, 26.41, -1698.78, 1776.74, 25.96, -1699.16],
        [1776.74, 25.96, -1699.16, 1769.83, 26.41, -1698.78, 1776.4, 27.13, -1696.19],
        [1769.83, 26.41, -1698.78, 1768.79, 26.77, -1697.97, 1776.4, 27.13, -1696.19],
        [1768.79, 26.77, -1697.97, 1768.27, 28.61, -1693.28, 1776.4, 27.13, -1696.19],
        [1768.27, 28.61, -1693.28, 1777.29, 28.79, -1691.81, 1776.4, 27.13, -1696.19],
        [1776.4, 27.13, -1696.19, 1777.29, 28.79, -1691.81, 1778.5, 27.16, -1695.86],
        [1777.29, 28.79, -1691.81, 1778.03, 28.79, -1691.72, 1778.5, 27.16, -1695.86]
      ]
    }],
    outline: [[1766.61, -1698.37], [1770.49, -1697.96], [1770.62, -1699.1], [1775.91, -1698.5], [1775.58, -1695.56], [1777.68, -1695.23], [1776.9, -1688.38], [1765.63, -1689.65]],
    doors: [
      { on: [[1776.9, -1688.38], [1777.68, -1695.23]], s: 3.45, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1765.63, -1689.65], [1776.9, -1688.38]], s: 5.67, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A flat-roofed building of 1970 (top 26.2; batch 2 of 11/1759/1024) east of the stable at Oberhöfji 2.1. No
    // photograph shows it (Mapillary has no street views of Oberhöfji, and the web search for its houses found none of
    // them): white render, two garage doors and a pale eaves slab are guessed.
    id: 'w1526297389', name: 'the building at Oberhöfji 3.1',
    exclude: [{ x: 1784.8, z: -1671.3, r: 3 }],
    floor: 20.65, storey: 2.65, base: 19.6, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 23.3,
    parts: [
      { ring: [[1788.57, -1672.37], [1788.77, -1675.56], [1781.36, -1676.03], [1780.78, -1666.93], [1787.44, -1666.51], [1787.82, -1672.41]], top: 26.18 }
    ],
    roofs: [],
    outline: [[1788.57, -1672.37], [1788.77, -1675.56], [1781.36, -1676.03], [1780.78, -1666.93], [1787.44, -1666.51], [1787.82, -1672.41]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[1788.77, -1675.56], [1781.36, -1676.03]], s: 1.86, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[1788.77, -1675.56], [1781.36, -1676.03]], s: 5.57, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // An old house of flats of 1900 (three storeys) in Oberhöfji under a dark saddle roof (batch 13 of 11/1759/1024), its
    // outline stepping out at its ends. No photograph shows it (Mapillary has no street views of Oberhöfji, and the web
    // search for its houses found none of them): cream render, green shutters, a top storey of dark logs and timber
    // balconies to the south are guessed.
    id: 'w127047355', name: 'the house of flats at Oberhöfji 3',
    exclude: [{ x: 1792.7, z: -1657.9, r: 3 }],
    floor: 20.87, storey: 2.77, base: 19.82, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 29.18, colour: C.logs },
    parts: [
      { ring: [[1799.69, -1655.27], [1800.28, -1664.6], [1795.01, -1664.94], [1795.07, -1665.79], [1786.1, -1666.36], [1785.12, -1650.8], [1791.4, -1650.38], [1791.36, -1649.74], [1798.19, -1649.31], [1798.57, -1655.34]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1800.84, 35.62, -1657.53, 1799.84, 35.62, -1657.59, 1800.63, 34.33, -1654.22],
        [1800.63, 34.33, -1654.22, 1799.84, 35.62, -1657.59, 1799.5, 34.32, -1654.28],
        [1799.84, 35.62, -1657.59, 1785.6, 35.62, -1658.49, 1799.5, 34.32, -1654.28],
        [1790.3, 31.96, -1648.8, 1799.12, 31.96, -1648.25, 1790.34, 32.21, -1649.45],
        [1799.12, 31.96, -1648.25, 1799.5, 34.32, -1654.28, 1790.34, 32.21, -1649.45],
        [1799.5, 34.32, -1654.28, 1785.6, 35.62, -1658.49, 1790.34, 32.21, -1649.45],
        [1790.34, 32.21, -1649.45, 1785.6, 35.62, -1658.49, 1784.06, 32.22, -1649.86],
        [1784.06, 32.22, -1649.86, 1785.6, 35.62, -1658.49, 1784.61, 35.62, -1658.55],
        [1784.61, 35.62, -1658.55, 1785.6, 35.62, -1658.49, 1785.17, 31.87, -1667.42],
        [1796.13, 31.88, -1666.73, 1785.17, 31.87, -1667.42, 1796.07, 32.24, -1665.87],
        [1785.17, 31.87, -1667.42, 1785.6, 35.62, -1658.49, 1796.07, 32.24, -1665.87],
        [1785.6, 35.62, -1658.49, 1799.84, 35.62, -1657.59, 1796.07, 32.24, -1665.87],
        [1796.07, 32.24, -1665.87, 1799.84, 35.62, -1657.59, 1801.34, 32.24, -1665.54],
        [1799.84, 35.62, -1657.59, 1800.84, 35.62, -1657.53, 1801.34, 32.24, -1665.54]
      ]
    }],
    outline: [[1799.69, -1655.27], [1800.28, -1664.6], [1795.01, -1664.94], [1795.07, -1665.79], [1786.1, -1666.36], [1785.12, -1650.8], [1791.4, -1650.38], [1791.36, -1649.74], [1798.19, -1649.31], [1798.57, -1655.34]],
    balconies: [
      { on: [[1785.12, -1650.8], [1791.4, -1650.38]], s0: 0.5, s1: 4.5, floors: [23.64], depth: 1.3, rail: 'carved' },
      { on: [[1785.12, -1650.8], [1791.4, -1650.38]], s0: 0.5, s1: 5.75, floors: [26.41, 29.18], depth: 1.3, rail: 'carved' },
      { on: [[1791.36, -1649.74], [1798.19, -1649.31]], s0: 0.5, s1: 6.25, floors: [26.41, 29.18], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[1798.19, -1649.31], [1798.57, -1655.34]], s: 3.02, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1795.22, -1658.79, 36.52]]
  },
  {
    // An old house of flats of 1900 (three storeys) at the foot of Oberhöfji under a dark saddle roof (batch 9 of
    // 11/1759/1024). No photograph shows it (Mapillary has no street views of Oberhöfji, and the web search for its houses
    // found none of them): white render, brown shutters, a top storey of dark logs and timber balconies are guessed.
    id: 'w127047401', name: 'the house of flats at Oberhöfji 1',
    exclude: [{ x: 1809.8, z: -1691.3, r: 3 }],
    floor: 20.85, storey: 2.78, base: 19.8, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 29.19, colour: C.logs },
    parts: [
      { ring: [[1812.06, -1699.31], [1812.08, -1700.31], [1802.6, -1700.55], [1802.31, -1685.89], [1807.73, -1685.84], [1807.65, -1682.1], [1817.55, -1681.9], [1817.61, -1684.84], [1816.34, -1684.86], [1816.63, -1699.28]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1801.29, 33.34, -1684.9, 1802.44, 36.27, -1692.7, 1801.44, 36.27, -1692.72],
        [1801.44, 36.27, -1692.72, 1802.44, 36.27, -1692.7, 1801.62, 32.92, -1701.57],
        [1813.11, 32.92, -1701.34, 1801.62, 32.92, -1701.57, 1813.08, 33.31, -1700.31],
        [1801.62, 32.92, -1701.57, 1802.44, 36.27, -1692.7, 1813.08, 33.31, -1700.31],
        [1802.44, 36.27, -1692.7, 1816.49, 36.27, -1692.42, 1813.08, 33.31, -1700.31],
        [1813.08, 33.31, -1700.31, 1816.49, 36.27, -1692.42, 1817.65, 33.29, -1700.28],
        [1817.65, 33.29, -1700.28, 1816.49, 36.27, -1692.42, 1817.49, 36.27, -1692.4],
        [1817.49, 36.27, -1692.4, 1816.49, 36.27, -1692.42, 1817.36, 33.82, -1685.84],
        [1818.63, 33.82, -1685.82, 1817.36, 33.82, -1685.84, 1818.53, 31.97, -1680.88],
        [1818.53, 31.97, -1680.88, 1817.36, 33.82, -1685.84, 1806.63, 31.96, -1681.12],
        [1806.63, 31.96, -1681.12, 1817.36, 33.82, -1685.84, 1806.71, 33.36, -1684.85],
        [1817.36, 33.82, -1685.84, 1816.49, 36.27, -1692.42, 1806.71, 33.36, -1684.85],
        [1816.49, 36.27, -1692.42, 1802.44, 36.27, -1692.7, 1806.71, 33.36, -1684.85],
        [1802.44, 36.27, -1692.7, 1801.29, 33.34, -1684.9, 1806.71, 33.36, -1684.85]
      ]
    }],
    outline: [[1812.06, -1699.31], [1812.08, -1700.31], [1802.6, -1700.55], [1802.31, -1685.89], [1807.73, -1685.84], [1807.65, -1682.1], [1817.55, -1681.9], [1817.61, -1684.84], [1816.34, -1684.86], [1816.63, -1699.28]],
    balconies: [
      { on: [[1802.31, -1685.89], [1807.73, -1685.84]], s0: 0.5, s1: 4.75, floors: [23.63, 26.41, 29.19], depth: 1.3, rail: 'timber' },
      { on: [[1807.65, -1682.1], [1817.55, -1681.9]], s0: 0.5, s1: 9.25, floors: [23.63, 26.41, 29.19], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1807.65, -1682.1], [1817.55, -1681.9]], s: 4.95, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1807.04, -1691.71, 37.17]]
  },
  {
    // A house of flats of 2006 (four storeys) at the top of Oberhöfji under a dark saddle roof (batch 3 of 11/1759/1024)
    // over a flat-roofed base wrapping its south and west (batch 1, top 28.5) with a terrace on it. No photograph shows it
    // (Mapillary has no street views of Oberhöfji, and the web search for its houses found none of them): broken white
    // render, a top storey of larch, dark frames, glass balconies and the terrace's railing are guessed.
    id: 'w127047371', name: 'the house of flats at Oberhöfji 3a',
    exclude: [{ x: 1817.9, z: -1641.3, r: 3 }, { x: 1817.4, z: -1644.7, r: 3 }],
    floor: 22.05, storey: 2.75, base: 21, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 33.05, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[1821.58, -1634.81], [1811.78, -1637.08], [1814.24, -1647.71], [1824.04, -1645.44]], roof: 0 },
      { ring: [[1821.67, -1635.22], [1821.8, -1635.19], [1825.51, -1651.19], [1812.92, -1654.1], [1809.21, -1638.1], [1811.88, -1637.48], [1814.24, -1647.71], [1824.04, -1645.44]], top: 28.53, railing: [0.2, 0.21, 0.22] }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1813.12, 35.26, -1649.51, 1812.98, 39.53, -1642.27, 1825.84, 35.26, -1646.57],
        [1812.98, 39.53, -1642.27, 1822.78, 39.53, -1640, 1825.84, 35.26, -1646.57],
        [1825.84, 35.26, -1646.57, 1822.78, 39.53, -1640, 1824.24, 39.53, -1639.66],
        [1824.24, 39.53, -1639.66, 1822.78, 39.53, -1640, 1822.7, 35.28, -1633.01],
        [1822.78, 39.53, -1640, 1812.98, 39.53, -1642.27, 1822.7, 35.28, -1633.01],
        [1822.7, 35.28, -1633.01, 1812.98, 39.53, -1642.27, 1809.98, 35.28, -1635.95],
        [1809.98, 35.28, -1635.95, 1812.98, 39.53, -1642.27, 1811.52, 39.53, -1642.6],
        [1812.98, 39.53, -1642.27, 1813.12, 35.26, -1649.51, 1811.52, 39.53, -1642.6]
      ]
    }],
    outline: [[1811.87, -1637.48], [1811.78, -1637.08], [1821.58, -1634.81], [1821.67, -1635.22], [1821.8, -1635.19], [1825.51, -1651.19], [1812.92, -1654.1], [1809.21, -1638.1]],
    balconies: [
      { on: [[1811.78, -1637.08], [1821.58, -1634.81]], s0: 0.5, s1: 9.5, floors: [27.55, 30.3, 33.05], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[1821.8, -1635.19], [1825.51, -1651.19]], s: 8.21, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A shed of 1921 high on the slope above the Baslerstrasse at the wood's edge under two grey saddle roofs (batches 1
    // and 2 of 11/1759/1026), a bee house in the building register. No photograph shows it: dark boards on a rubble foot,
    // a row of small windows and a door are guessed.
    id: 'w127047427', name: 'the shed at Baslerstrasse 6.1 (a bee house in the register)',
    exclude: [{ x: 1840.4, z: -1873, r: 3 }, { x: 1838.5, z: -1866, r: 3 }],
    floor: 58, storey: 3.3, base: 56.95, colour: C.barn, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 61.3, colour: C.barn },
    winUpTo: 61.3,
    parts: [
      { ring: [[1841.99, -1870.19], [1842.54, -1874.24], [1838.63, -1874.77], [1838.08, -1870.72]], roof: 0 },
      { ring: [[1843.13, -1870.04], [1841.88, -1860.78], [1833.78, -1861.88], [1835.04, -1871.13]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1841.99, 65.42, -1870.19, 1840.49, 66.37, -1874.51, 1839.94, 66.37, -1870.47],
        [1839.94, 66.37, -1870.47, 1840.49, 66.37, -1874.51, 1838.08, 65.45, -1870.72],
        [1837.09, 64.96, -1870.86, 1838.08, 65.45, -1870.72, 1837.78, 64.96, -1875.89],
        [1838.08, 65.45, -1870.72, 1840.49, 66.37, -1874.51, 1837.78, 64.96, -1875.89],
        [1837.78, 64.96, -1875.89, 1840.49, 66.37, -1874.51, 1840.63, 66.37, -1875.5],
        [1840.63, 66.37, -1875.5, 1840.49, 66.37, -1874.51, 1843.66, 64.96, -1875.09],
        [1840.49, 66.37, -1874.51, 1841.99, 65.42, -1870.19, 1843.66, 64.96, -1875.09],
        [1841.99, 65.42, -1870.19, 1842.98, 64.96, -1870.06, 1843.66, 64.96, -1875.09]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1838.94, 67.95, -1871.61, 1838.81, 67.95, -1870.62, 1844.26, 65.02, -1870.89],
        [1844.26, 65.02, -1870.89, 1838.81, 67.95, -1870.62, 1842.73, 65.02, -1859.66],
        [1838.81, 67.95, -1870.62, 1837.55, 67.95, -1861.37, 1842.73, 65.02, -1859.66],
        [1842.73, 65.02, -1859.66, 1837.55, 67.95, -1861.37, 1837.42, 67.95, -1860.38],
        [1837.42, 67.95, -1860.38, 1837.55, 67.95, -1861.37, 1832.66, 65.02, -1861.02],
        [1832.66, 65.02, -1861.02, 1837.55, 67.95, -1861.37, 1834.18, 65.02, -1872.26],
        [1837.55, 67.95, -1861.37, 1838.81, 67.95, -1870.62, 1834.18, 65.02, -1872.26],
        [1838.81, 67.95, -1870.62, 1838.94, 67.95, -1871.61, 1834.18, 65.02, -1872.26]
      ]
    }],
    outline: [[1835.04, -1871.13], [1833.78, -1861.88], [1841.88, -1860.78], [1843.13, -1870.04], [1841.99, -1870.19], [1842.54, -1874.24], [1838.63, -1874.77], [1838.08, -1870.72]],
    doors: [
      { on: [[1841.99, -1870.19], [1842.54, -1874.24]], s: 2.04, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1841.88, -1860.78], [1843.13, -1870.04]], s: 4.67, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An old stable of 1900 at the top of Oberhöfji under a grey saddle roof (batch 7 of 11/1759/1024); the survey's thin
    // slabs at its north (batches 0 and 12, under a metre high: its hay bridge or a ramp) are taken out and not built. No
    // photograph shows it (Mapillary has no street views of Oberhöfji, and the web search for its houses found none of
    // them): dark boards over a rubble foot and its hay door are guessed.
    id: 'w127047341', name: 'the stable at Oberhöfji 5.1',
    exclude: [{ x: 1849, z: -1656, r: 3 }, { x: 1848.8, z: -1651.6, r: 3 }],
    floor: 26.1, storey: 2.65, base: 25.05, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 28.75, colour: C.barn },
    winUpTo: 28.75,
    parts: [
      { ring: [[1851.86, -1652.35], [1852.48, -1658.94], [1846.06, -1659.55], [1845.44, -1652.96]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1844.74, 35.5, -1656.19, 1845.74, 35.5, -1656.09, 1845.16, 33.48, -1660.63],
        [1845.16, 33.48, -1660.63, 1845.74, 35.5, -1656.09, 1853.57, 33.48, -1659.84],
        [1845.74, 35.5, -1656.09, 1852.15, 35.5, -1655.48, 1853.57, 33.48, -1659.84],
        [1853.57, 33.48, -1659.84, 1852.15, 35.5, -1655.48, 1853.15, 35.5, -1655.39],
        [1853.15, 35.5, -1655.39, 1852.15, 35.5, -1655.48, 1852.76, 33.48, -1651.26],
        [1852.15, 35.5, -1655.48, 1845.74, 35.5, -1656.09, 1852.76, 33.48, -1651.26],
        [1852.76, 33.48, -1651.26, 1845.74, 35.5, -1656.09, 1844.35, 33.48, -1652.06],
        [1845.74, 35.5, -1656.09, 1844.74, 35.5, -1656.19, 1844.35, 33.48, -1652.06]
      ]
    }],
    outline: [[1851.86, -1652.35], [1852.48, -1658.94], [1846.06, -1659.55], [1845.44, -1652.96]],
    doors: [
      { on: [[1846.06, -1659.55], [1845.44, -1652.96]], s: 3.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1851.86, -1652.35], [1852.48, -1658.94]], s: 3.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A flat-roofed house of 1900 (top 25.9; batch 2 of 11/1759/1025) south of the Flüelastrasse at the valley's mouth.
    // Mapillary street views of 2025 and 2026 from the road to its east and west (camera at 1895/-1763 looking 275° with
    // the house at 251°, and at 1846/-1768 with the house at 139°: sure) show a low box of beige render under a flat roof
    // with a thin overhang, a large poster on its road side and a door; taken from them (the poster left out). Its south
    // side is guessed.
    id: 'w127047373', name: 'the house at Flüelastrasse 24.1',
    exclude: [{ x: 1861.6, z: -1752, r: 3 }],
    floor: 18.06, storey: 2.9, base: 17.01, colour: C.beige, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1866.39, -1756.05], [1866.63, -1748.12], [1856.84, -1747.82], [1856.6, -1755.75]], top: 25.86 }
    ],
    roofs: [],
    outline: [[1866.39, -1756.05], [1866.63, -1748.12], [1856.84, -1747.82], [1856.6, -1755.75]],
    cornice: { out: 0.45, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[1856.84, -1747.82], [1866.63, -1748.12]], s: 4.9, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The flat-roofed huts of the Restaurant Chalet Velo (the bikers' meeting place at the valley's mouth, 1984; tops 25.2
    // and 23.1; batches 1 and 0 of 11/1760/1025) south of the Flüelastrasse, the first without an id in OpenStreetMap. The
    // web search for its name found its own photographs (sure): huts of dark weathered logs and boards under low roofs
    // with deep eaves, a bar under umbrellas on a gravel yard; Mapillary's views of 2016 from the road (camera at
    // 1840–1858/-1767) show the timber huts behind the trees. Taken from them; the umbrellas, the banner and the yard's
    // benches are left out.
    id: 'w539187168', name: 'Restaurant Chalet Velo, its kiosk and bar (Flüelastrasse 26)',
    exclude: [{ x: 1900, z: -1752.4, r: 3 }, { x: 1889.3, z: -1751.7, r: 3 }],
    floor: 18.49, storey: 2.9, base: 17.44, colour: C.honeyLogs, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1906.26, -1748.91], [1906.74, -1755.42], [1893.82, -1756.36], [1893.25, -1748.5], [1898.42, -1748.13], [1898.45, -1749.11]], top: 25.2, colour: C.honeyLogs, timber: 'all' },
      { ring: [[1893.78, -1748.97], [1894.62, -1748.91], [1894.62, -1748.79], [1884.07, -1749.53], [1884.42, -1754.52], [1894.14, -1753.83]], top: 23.08, colour: C.honeyLogs, timber: 'all' }
    ],
    roofs: [],
    outline: [[1906.26, -1748.91], [1906.74, -1755.42], [1893.82, -1756.36], [1893.64, -1753.87], [1884.42, -1754.52], [1884.07, -1749.53], [1893.28, -1748.88], [1893.25, -1748.5], [1898.42, -1748.13], [1898.45, -1749.11]],
    cornice: { out: 0.6, thick: 0.25, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[1893.25, -1748.5], [1898.42, -1748.13]], s: 2.59, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The restaurant's main hut of the Chalet Velo (1984; batch 2 of 11/1760/1025) south of the Flüelastrasse under a low
    // saddle roof, its flat-roofed bar beside it. The web search's photographs of the place (sure) show a long hut of dark
    // weathered logs with small windows and a deep eaves over its terrace; taken from them: logs from its foot, a terrace
    // at the ground before it guessed as a balcony-less front.
    id: 'w127047357', name: 'Restaurant Chalet Velo (Flüelastrasse 26)',
    exclude: [{ x: 1903.9, z: -1744.1, r: 3 }],
    floor: 19.17, storey: 2.81, base: 18.12, colour: C.honeyLogs, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1898.21, -1739.83], [1909.26, -1739.55], [1909.5, -1748.83], [1898.45, -1749.11]], roof: 0, colour: C.honeyLogs, timber: 'all' }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1900.93, 26.78, -1745.44, 1898.39, 26.15, -1746.99, 1898.3, 26.15, -1743.32],
        [1898.39, 26.15, -1746.99, 1897.65, 25.97, -1747.44, 1898.3, 26.15, -1743.32],
        [1898.3, 26.15, -1743.32, 1897.65, 25.97, -1747.44, 1897.53, 25.97, -1742.7],
        [1909.27, 25.26, -1739.94, 1909.5, 25.26, -1748.8, 1905.94, 26.78, -1745.31],
        [1905.94, 26.78, -1745.31, 1909.5, 25.26, -1748.8, 1905.78, 25.14, -1749.19],
        [1905.78, 25.14, -1749.19, 1909.5, 25.26, -1748.8, 1905.82, 24.93, -1749.67],
        [1905.82, 24.93, -1749.67, 1909.5, 25.26, -1748.8, 1910.27, 24.93, -1749.56],
        [1909.5, 25.26, -1748.8, 1909.27, 25.26, -1739.94, 1910.27, 24.93, -1749.56],
        [1910.27, 24.93, -1749.56, 1909.27, 25.26, -1739.94, 1909.99, 24.93, -1738.78],
        [1909.99, 24.93, -1738.78, 1909.27, 25.26, -1739.94, 1897.44, 24.93, -1739.1],
        [1897.53, 25.97, -1742.7, 1897.44, 24.93, -1739.1, 1898.3, 26.15, -1743.32],
        [1898.3, 26.15, -1743.32, 1897.44, 24.93, -1739.1, 1900.93, 26.78, -1745.44],
        [1897.44, 24.93, -1739.1, 1909.27, 25.26, -1739.94, 1900.93, 26.78, -1745.44],
        [1909.27, 25.26, -1739.94, 1905.94, 26.78, -1745.31, 1900.93, 26.78, -1745.44],
        [1905.94, 26.78, -1745.31, 1905.78, 25.14, -1749.19, 1900.93, 26.78, -1745.44],
        [1905.78, 25.14, -1749.19, 1897.7, 25.14, -1749.39, 1900.93, 26.78, -1745.44],
        [1900.93, 26.78, -1745.44, 1897.7, 25.14, -1749.39, 1898.39, 26.15, -1746.99],
        [1898.39, 26.15, -1746.99, 1897.7, 25.14, -1749.39, 1897.65, 25.97, -1747.44]
      ]
    }],
    outline: [[1898.21, -1739.83], [1909.26, -1739.55], [1909.5, -1748.83], [1898.45, -1749.11]],
    doors: [
      { on: [[1898.21, -1739.83], [1909.26, -1739.55]], s: 5.53, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1902.66, -1744.49, 27.68]]
  },
  {
    // Two family houses built together (6a of 1900, three storeys; 6 of 1961, two) low on the Höhwaldstrasse under one
    // stepped dark saddle roof (batch 8 of 11/1761/1040, which holds both and has no id in OpenStreetMap) and a small
    // higher block at their east (batch 6, top 22.4); OpenStreetMap draws 6 apart as w1528049846: its walls are the
    // house's. No photograph shows it (Mapillary has no street views of the Höhwaldstrasse; the web search for the
    // street's houses found holiday chalets whose place it does not name): broken white render under storeys of dark logs,
    // green shutters and timber balconies to the lake are guessed.
    id: 'w967261898', name: 'the houses at Höhwaldstrasse 6 and 6a',
    exclude: [{ x: 2088.3, z: -3403.4, r: 3 }, { x: 2093, z: -3402.5, r: 3 }],
    floor: 11.64, storey: 2.65, base: 10.59, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1528049846'],
    timber: { from: 16.94, colour: C.logs },
    parts: [
      { ring: [[2080.55, -3411.54], [2086.41, -3414.95], [2091.72, -3405.82], [2090.26, -3404.96], [2095.94, -3395.21], [2089.92, -3391.7], [2084.41, -3401.16], [2086.04, -3402.11]], roof: 0 },
      { ring: [[2092.58, -3405.47], [2095.38, -3400.66], [2093.43, -3399.52], [2090.63, -3404.33]], top: 22.4 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2089.83, 19.69, -3391.36, 2086.97, 21.7, -3396.77, 2086.75, 21.7, -3396.65],
        [2086.75, 21.7, -3396.65, 2086.97, 21.7, -3396.77, 2084.07, 19.69, -3401.25],
        [2084.07, 19.69, -3401.25, 2086.97, 21.7, -3396.77, 2085.92, 19.69, -3402.32],
        [2086.97, 21.7, -3396.77, 2092.99, 21.7, -3400.28, 2085.92, 19.69, -3402.32],
        [2085.92, 19.69, -3402.32, 2092.99, 21.7, -3400.28, 2090.31, 19.69, -3404.88],
        [2090.31, 19.69, -3404.88, 2092.99, 21.7, -3400.28, 2090.53, 19.69, -3405],
        [2090.53, 19.69, -3405, 2092.99, 21.7, -3400.28, 2093.2, 21.7, -3400.4],
        [2093.2, 21.7, -3400.4, 2092.99, 21.7, -3400.28, 2096.28, 19.69, -3395.12],
        [2092.99, 21.7, -3400.28, 2086.97, 21.7, -3396.77, 2096.28, 19.69, -3395.12],
        [2086.97, 21.7, -3396.77, 2089.83, 19.69, -3391.36, 2096.28, 19.69, -3395.12],
        [2089.75, 20.95, -3409.71, 2089.53, 20.95, -3409.58, 2092.06, 19.23, -3405.73],
        [2090.39, 19.23, -3404.75, 2092.06, 19.23, -3405.73, 2090.31, 19.29, -3404.88],
        [2092.06, 19.23, -3405.73, 2089.53, 20.95, -3409.58, 2090.31, 19.29, -3404.88],
        [2089.53, 20.95, -3409.58, 2083.68, 20.95, -3406.17, 2090.31, 19.29, -3404.88],
        [2090.31, 19.29, -3404.88, 2083.68, 20.95, -3406.17, 2085.92, 19.29, -3402.32],
        [2085.99, 19.23, -3402.19, 2085.92, 19.29, -3402.32, 2085.78, 19.23, -3402.07],
        [2085.78, 19.23, -3402.07, 2085.92, 19.29, -3402.32, 2083.46, 20.95, -3406.05],
        [2085.92, 19.29, -3402.32, 2083.68, 20.95, -3406.17, 2083.46, 20.95, -3406.05],
        [2083.46, 20.95, -3406.05, 2083.68, 20.95, -3406.17, 2080.21, 19.23, -3411.63],
        [2080.21, 19.23, -3411.63, 2083.68, 20.95, -3406.17, 2086.5, 19.23, -3415.29],
        [2083.68, 20.95, -3406.17, 2089.53, 20.95, -3409.58, 2086.5, 19.23, -3415.29],
        [2089.53, 20.95, -3409.58, 2089.75, 20.95, -3409.71, 2086.5, 19.23, -3415.29]
      ]
    }],
    outline: [[2086.04, -3402.11], [2084.41, -3401.16], [2089.92, -3391.7], [2095.94, -3395.21], [2093.43, -3399.52], [2095.38, -3400.66], [2092.58, -3405.47], [2090.63, -3404.33], [2090.26, -3404.96], [2091.72, -3405.82], [2086.41, -3414.95], [2080.55, -3411.54]],
    balconies: [
      { on: [[2084.41, -3401.16], [2089.92, -3391.7]], s0: 0.5, s1: 10.25, floors: [14.29, 16.94], depth: 1.3, rail: 'carved' },
      { on: [[2080.55, -3411.54], [2086.04, -3402.11]], s0: 0.5, s1: 10.25, floors: [14.29, 16.94], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[2095.38, -3400.66], [2092.58, -3405.47]], s: 2.78, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2089.46, -3397.18, 22.6]]
  },
  {
    // A family house of two storeys on the Höhwaldstrasse's lower loop under a dark saddle roof (batch 7 of 11/1761/1040).
    // No photograph shows it (Mapillary has no street views of the Höhwaldstrasse; the web search for the street's houses
    // found holiday chalets whose place it does not name): white render, brown shutters, larch on its top storey and a
    // timber balcony to the lake are guessed.
    id: 'w1528049848', name: 'the house at Höhwaldstrasse 10',
    exclude: [{ x: 2097.4, z: -3370.1, r: 3 }],
    floor: 11.51, storey: 2.65, base: 10.46, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 16.81, colour: C.larch },
    parts: [
      { ring: [[2097.17, -3363.58], [2091.69, -3373.14], [2097.54, -3376.5], [2103.02, -3366.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2094.75, 21.32, -3367.79, 2100.61, 21.32, -3371.15, 2097.72, 19.19, -3377.18],
        [2097.72, 19.19, -3377.18, 2100.61, 21.32, -3371.15, 2101.04, 21.32, -3371.4],
        [2101.04, 21.32, -3371.4, 2100.61, 21.32, -3371.15, 2103.71, 19.87, -3366.76],
        [2103.71, 19.87, -3366.76, 2100.61, 21.32, -3371.15, 2096.99, 19.87, -3362.9],
        [2100.61, 21.32, -3371.15, 2094.75, 21.32, -3367.79, 2096.99, 19.87, -3362.9],
        [2096.99, 19.87, -3362.9, 2094.75, 21.32, -3367.79, 2094.32, 21.32, -3367.54],
        [2094.32, 21.32, -3367.54, 2094.75, 21.32, -3367.79, 2091, 19.19, -3373.32],
        [2094.75, 21.32, -3367.79, 2097.72, 19.19, -3377.18, 2091, 19.19, -3373.32]
      ]
    }],
    outline: [[2097.17, -3363.58], [2091.69, -3373.14], [2097.54, -3376.5], [2103.02, -3366.94]],
    balconies: [
      { on: [[2091.69, -3373.14], [2097.17, -3363.58]], s0: 0.5, s1: 10.5, floors: [14.16, 16.81], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[2103.02, -3366.94], [2097.54, -3376.5]], s: 5.51, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2098.24, -3370.83, 22.22]]
  },
  {
    // A family house of two storeys beside Höhwaldstrasse 10 under a dark saddle roof (batches 12 and 4 of 11/1761/1040).
    // No photograph shows it (Mapillary has no street views of the Höhwaldstrasse; the web search for the street's houses
    // found holiday chalets whose place it does not name): cream render, green shutters, a top storey of dark logs and a
    // timber balcony are guessed.
    id: 'w116881281', name: 'the house at Höhwaldstrasse 10a',
    exclude: [{ x: 2100.7, z: -3359.1, r: 3 }, { x: 2101.9, z: -3364.7, r: 3 }],
    floor: 10.65, storey: 3.3, base: 9.6, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 13.95, colour: C.logs },
    parts: [
      { ring: [[2100.47, -3365.47], [2105.63, -3356.49], [2100.28, -3353.42], [2095.62, -3362.28], [2098.28, -3363.81]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2097.1, 17.79, -3363.71, 2094.96, 17.79, -3362.47, 2097.17, 17.83, -3363.58],
        [2094.96, 17.79, -3362.47, 2097.86, 19.28, -3358.04, 2097.17, 17.83, -3363.58],
        [2098.1, 17.83, -3364.11, 2097.98, 17.83, -3364.04, 2098.18, 17.88, -3363.99],
        [2098.18, 17.88, -3363.99, 2097.98, 17.83, -3364.04, 2098.28, 17.93, -3363.81],
        [2097.98, 17.83, -3364.04, 2097.17, 17.83, -3363.58, 2098.28, 17.93, -3363.81],
        [2097.17, 17.83, -3363.58, 2097.86, 19.28, -3358.04, 2098.28, 17.93, -3363.81],
        [2098.28, 17.83, -3364.22, 2098.46, 17.93, -3363.91, 2100.47, 17.83, -3365.47],
        [2100.47, 17.83, -3365.47, 2098.46, 17.93, -3363.91, 2101.5, 18.41, -3363.67],
        [2098.46, 17.93, -3363.91, 2098.28, 17.93, -3363.81, 2101.5, 18.41, -3363.67],
        [2098.28, 17.93, -3363.81, 2097.86, 19.28, -3358.04, 2101.5, 18.41, -3363.67],
        [2097.86, 19.28, -3358.04, 2103.03, 19.28, -3361.01, 2101.5, 18.41, -3363.67],
        [2101.5, 18.41, -3363.67, 2103.03, 19.28, -3361.01, 2101.94, 18.41, -3363.92],
        [2101.94, 18.41, -3363.92, 2103.03, 19.28, -3361.01, 2103.47, 19.28, -3361.26],
        [2103.47, 19.28, -3361.26, 2103.03, 19.28, -3361.01, 2106.31, 17.92, -3356.3],
        [2103.03, 19.28, -3361.01, 2097.86, 19.28, -3358.04, 2106.31, 17.92, -3356.3],
        [2106.31, 17.92, -3356.3, 2097.86, 19.28, -3358.04, 2100.08, 17.92, -3352.73],
        [2100.08, 17.92, -3352.73, 2097.86, 19.28, -3358.04, 2097.42, 19.28, -3357.79],
        [2097.86, 19.28, -3358.04, 2094.96, 17.79, -3362.47, 2097.42, 19.28, -3357.79]
      ]
    }],
    outline: [[2100.47, -3365.47], [2105.63, -3356.49], [2100.28, -3353.42], [2095.62, -3362.28], [2098.28, -3363.81]],
    balconies: [
      { on: [[2095.62, -3362.28], [2100.28, -3353.42]], s0: 0.5, s1: 9.5, floors: [13.95], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[2095.62, -3362.28], [2100.28, -3353.42]], s: 5.01, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2100.9, -3360.83, 20.18]]
  },
  {
    // A holiday house of 1965 (two storeys) alone in the meadows east of Oberhöfji under a dark saddle roof (batch 0 of
    // 11/1761/1024). No photograph shows it (Mapillary has no street views of Oberhöfji, and the web search for its houses
    // found none of them): white render, brown shutters, larch on its top storey and a timber balcony are guessed.
    id: 'w177950808', name: 'Ferienhaus at Oberhöfji 9',
    exclude: [{ x: 2098.6, z: -1651.6, r: 3 }],
    floor: 49.45, storey: 2.65, base: 48.4, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 54.75, colour: C.larch },
    parts: [
      { ring: [[2103.79, -1647.38], [2103.82, -1655.66], [2093.29, -1655.71], [2093.26, -1647.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2092.28, 58.73, -1651.57, 2093.28, 58.73, -1651.57, 2092.3, 56.89, -1656.71],
        [2092.3, 56.89, -1656.71, 2093.28, 58.73, -1651.57, 2104.83, 56.89, -1656.66],
        [2093.28, 58.73, -1651.57, 2103.81, 58.73, -1651.52, 2104.83, 56.89, -1656.66],
        [2104.83, 56.89, -1656.66, 2103.81, 58.73, -1651.52, 2104.81, 58.73, -1651.52],
        [2104.81, 58.73, -1651.52, 2103.81, 58.73, -1651.52, 2104.78, 57, -1646.38],
        [2103.81, 58.73, -1651.52, 2093.28, 58.73, -1651.57, 2104.78, 57, -1646.38],
        [2104.78, 57, -1646.38, 2093.28, 58.73, -1651.57, 2092.25, 57, -1646.43],
        [2093.28, 58.73, -1651.57, 2092.28, 58.73, -1651.57, 2092.25, 57, -1646.43]
      ]
    }],
    outline: [[2103.79, -1647.38], [2103.82, -1655.66], [2093.29, -1655.71], [2093.26, -1647.43]],
    balconies: [
      { on: [[2093.26, -1647.43], [2103.79, -1647.38]], s0: 0.5, s1: 10, floors: [52.1, 54.75], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[2103.82, -1655.66], [2093.29, -1655.71]], s: 5.27, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2096.66, -1650.65, 59.63]]
  },
  {
    // The house Surlej (three storeys) below the Höhwaldstrasse above the lake under a dark saddle roof with deep eaves
    // (batch 0 of 11/1761/1041). The web search for its name found the holiday flats' own photographs (fairly sure: the
    // name on its wall, the lake below it, three storeys under a wide gable): pale yellow render with white-framed
    // windows, two carved timber balconies across its gable front and a gable of brown boards, a glazed timber veranda
    // three storeys high at one corner, an arched door; taken from them, the gable front put to the lake (south-west). The
    // veranda is drawn as a glazed front on the stepped-back stretch of that side; the sgraffito corners and the name are
    // left out; its other sides are guessed.
    id: 'w329953508', name: 'Haus Surlej (Höhwaldstrasse 7)',
    exclude: [{ x: 2109.1, z: -3498.3, r: 3 }],
    floor: 21.84, storey: 2.65, base: 20.79, colour: C.paleYellow, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 29.68, colour: C.larch },
    parts: [
      { ring: [[2114.66, -3488.43], [2120.38, -3495.09], [2114.99, -3499.72], [2116.61, -3501.61], [2108.85, -3508.28], [2097.94, -3495.58], [2105.73, -3488.89], [2109.35, -3492.99]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2108.74, 31.37, -3509.69, 2112.69, 34.52, -3504.98, 2113.34, 34.52, -3505.74],
        [2113.34, 34.52, -3505.74, 2112.69, 34.52, -3504.98, 2118.02, 32.12, -3501.72],
        [2118.02, 32.12, -3501.72, 2112.69, 34.52, -3504.98, 2116.4, 32.12, -3499.82],
        [2114.77, 29.35, -3487.02, 2121.79, 29.35, -3495.2, 2109.44, 32.08, -3491.59],
        [2121.79, 29.35, -3495.2, 2116.4, 32.12, -3499.82, 2109.44, 32.08, -3491.59],
        [2116.4, 32.12, -3499.82, 2112.69, 34.52, -3504.98, 2109.44, 32.08, -3491.59],
        [2112.69, 34.52, -3504.98, 2101.79, 34.52, -3492.28, 2109.44, 32.08, -3491.59],
        [2109.44, 32.08, -3491.59, 2101.79, 34.52, -3492.28, 2105.83, 32.11, -3487.49],
        [2105.83, 32.11, -3487.49, 2101.79, 34.52, -3492.28, 2101.13, 34.52, -3491.52],
        [2101.13, 34.52, -3491.52, 2101.79, 34.52, -3492.28, 2096.53, 31.37, -3495.47],
        [2101.79, 34.52, -3492.28, 2112.69, 34.52, -3504.98, 2096.53, 31.37, -3495.47],
        [2112.69, 34.52, -3504.98, 2108.74, 31.37, -3509.69, 2096.53, 31.37, -3495.47]
      ]
    }],
    outline: [[2114.66, -3488.43], [2120.38, -3495.09], [2114.99, -3499.72], [2116.61, -3501.61], [2108.85, -3508.28], [2097.94, -3495.58], [2105.73, -3488.89], [2109.35, -3492.99]],
    balconies: [
      { on: [[2097.94, -3495.58], [2105.73, -3488.89]], s0: 0.5, s1: 9.75, floors: [24.49, 27.14], depth: 1.4, rail: 'carved' }
    ],
    doors: [
      { on: [[2108.85, -3508.28], [2097.94, -3495.58]], s: 8.37, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2108.38, -3501.35, 35.42]],
    glazing: [
      { on: [[2109.35, -3492.99], [2114.66, -3488.43]], s0: 0.35, s1: 6.65, y0: 23.3, y1: 29.4 }
    ]
  },
  {
    // A family house of 1961 (two storeys) on the Höhwaldstrasse under a dark saddle roof (batches 14 and 9 of
    // 11/1761/1040). No photograph shows it (Mapillary has no street views of the Höhwaldstrasse; the web search for the
    // street's houses found holiday chalets whose place it does not name): white render, green shutters, larch on its top
    // storey and a timber balcony are guessed.
    id: 'w1528049847', name: 'the house at Höhwaldstrasse 8',
    exclude: [{ x: 2110.6, z: -3388.3, r: 3 }, { x: 2109.4, z: -3383.7, r: 3 }],
    floor: 15.42, storey: 2.65, base: 14.37, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 20.72, colour: C.larch },
    parts: [
      { ring: [[2112.7, -3384.9], [2114.33, -3385.81], [2111.2, -3391.46], [2106.8, -3389.01]], roof: 0 },
      { ring: [[2110.79, -3388.41], [2114.4, -3381.77], [2109.13, -3378.86], [2104.27, -3387.61], [2106.8, -3389.01]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2111.45, 25.56, -3388.77, 2112.4, 25.56, -3389.29, 2109.91, 24.4, -3391.6],
        [2109.91, 24.4, -3391.6, 2112.4, 25.56, -3389.29, 2111.49, 24.4, -3392.48],
        [2111.49, 24.4, -3392.48, 2112.4, 25.56, -3389.29, 2113.06, 25.56, -3389.66],
        [2113.06, 25.56, -3389.66, 2112.4, 25.56, -3389.29, 2115.35, 23.95, -3385.52],
        [2113.05, 23.95, -3384.24, 2115.35, 23.95, -3385.52, 2112.7, 24.2, -3384.9],
        [2115.35, 23.95, -3385.52, 2112.4, 25.56, -3389.29, 2112.7, 24.2, -3384.9],
        [2112.4, 25.56, -3389.29, 2111.45, 25.56, -3388.77, 2112.7, 24.2, -3384.9],
        [2112.7, 24.2, -3384.9, 2111.45, 25.56, -3388.77, 2110.79, 25.56, -3388.41],
        [2111.45, 25.56, -3388.77, 2109.91, 24.4, -3391.6, 2110.79, 25.56, -3388.41],
        [2108, 25.56, -3386.85, 2110.79, 25.56, -3388.41, 2106.8, 24.67, -3389.01],
        [2110.79, 25.56, -3388.41, 2109.91, 24.4, -3391.6, 2106.8, 24.67, -3389.01],
        [2109.91, 24.4, -3391.6, 2105.78, 24.4, -3389.31, 2106.8, 24.67, -3389.01],
        [2106.8, 24.67, -3389.01, 2105.78, 24.4, -3389.31, 2106.14, 24.67, -3388.65]
      ]
    }, {
      skin: 'roof',
      tris: [
        [2111.86, 25.39, -3386.44, 2106.56, 25.39, -3383.5, 2115.41, 23.7, -3381.48],
        [2115.41, 23.7, -3381.48, 2106.56, 25.39, -3383.5, 2108.84, 23.7, -3377.83],
        [2108.84, 23.7, -3377.83, 2106.56, 25.39, -3383.5, 2105.9, 25.39, -3383.14],
        [2105.9, 25.39, -3383.14, 2106.56, 25.39, -3383.5, 2103.25, 23.43, -3387.9],
        [2105.78, 23.43, -3389.31, 2103.25, 23.43, -3387.9, 2106.14, 23.7, -3388.65],
        [2106.8, 23.7, -3389.01, 2106.14, 23.7, -3388.65, 2108, 24.59, -3386.85],
        [2106.14, 23.7, -3388.65, 2103.25, 23.43, -3387.9, 2108, 24.59, -3386.85],
        [2103.25, 23.43, -3387.9, 2106.56, 25.39, -3383.5, 2108, 24.59, -3386.85],
        [2106.56, 25.39, -3383.5, 2111.86, 25.39, -3386.44, 2108, 24.59, -3386.85],
        [2108, 24.59, -3386.85, 2111.86, 25.39, -3386.44, 2110.79, 24.59, -3388.41],
        [2111.45, 24.59, -3388.77, 2110.79, 24.59, -3388.41, 2112.52, 25.39, -3386.81],
        [2110.79, 24.59, -3388.41, 2111.86, 25.39, -3386.44, 2112.52, 25.39, -3386.81],
        [2111.86, 25.39, -3386.44, 2115.41, 23.7, -3381.48, 2112.52, 25.39, -3386.81]
      ]
    }],
    outline: [[2104.27, -3387.61], [2109.13, -3378.86], [2114.4, -3381.77], [2112.7, -3384.9], [2114.33, -3385.81], [2111.2, -3391.46]],
    balconies: [
      { on: [[2104.27, -3387.61], [2109.13, -3378.86]], s0: 0.5, s1: 9.5, floors: [18.07, 20.72], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[2114.33, -3385.81], [2111.2, -3391.46]], s: 3.23, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2110.85, -3389.46, 26.46]]
  },
  {
    // An old family house of 1900 (two storeys) beside Höhwaldstrasse 8 under a dark saddle roof (batches 1 and 0 of
    // 11/1761/1040): a Walser house. No photograph shows it (Mapillary has no street views of the Höhwaldstrasse; the web
    // search for the street's houses found holiday chalets whose place it does not name): a rendered stone ground floor
    // under a storey of dark logs, brown shutters and a timber balcony are guessed.
    id: 'w116881274', name: 'the house at Höhwaldstrasse 8a',
    exclude: [{ x: 2113.5, z: -3380, r: 3 }, { x: 2112.4, z: -3373.7, r: 3 }],
    floor: 14.04, storey: 2.65, base: 12.99, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 19.34, colour: C.logs },
    parts: [
      { ring: [[2106.99, -3377.67], [2111.92, -3368.78], [2117.67, -3371.97], [2114.42, -3377.83], [2116.07, -3378.75], [2114.4, -3381.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2116.07, 23.84, -3380.27, 2115.42, 23.84, -3379.91, 2117.08, 23.16, -3378.45],
        [2114.78, 23.16, -3377.18, 2117.08, 23.16, -3378.45, 2114.42, 23.4, -3377.83],
        [2117.08, 23.16, -3378.45, 2115.42, 23.84, -3379.91, 2114.42, 23.4, -3377.83],
        [2115.42, 23.84, -3379.91, 2114.43, 23.84, -3379.36, 2114.42, 23.4, -3377.83],
        [2114.42, 23.4, -3377.83, 2114.43, 23.84, -3379.36, 2113.77, 23.84, -3379],
        [2110.89, 23.84, -3377.4, 2113.77, 23.84, -3379, 2109.86, 23.35, -3379.25],
        [2109.86, 23.35, -3379.25, 2113.77, 23.84, -3379, 2112.74, 23.35, -3380.85],
        [2113.77, 23.84, -3379, 2114.43, 23.84, -3379.36, 2112.74, 23.35, -3380.85],
        [2112.74, 23.35, -3380.85, 2114.43, 23.84, -3379.36, 2114.39, 23.35, -3381.76],
        [2114.43, 23.84, -3379.36, 2115.42, 23.84, -3379.91, 2114.39, 23.35, -3381.76],
        [2114.39, 23.35, -3381.76, 2115.42, 23.84, -3379.91, 2114.4, 23.35, -3381.77],
        [2115.42, 23.84, -3379.91, 2116.07, 23.84, -3380.27, 2114.4, 23.35, -3381.77],
        [2114.03, 23.18, -3382.44, 2114.4, 23.35, -3381.77, 2114.68, 23.18, -3382.79],
        [2114.4, 23.35, -3381.77, 2116.07, 23.84, -3380.27, 2114.68, 23.18, -3382.79],
        [2108.77, 22.87, -3372.92, 2109.42, 22.87, -3373.28, 2105.97, 21.55, -3377.96],
        [2108.77, 21.55, -3379.51, 2105.97, 21.55, -3377.96, 2109.13, 21.73, -3378.86],
        [2109.86, 21.73, -3379.25, 2109.14, 21.73, -3378.85, 2110.89, 22.21, -3377.4],
        [2109.14, 21.73, -3378.85, 2105.97, 21.55, -3377.96, 2110.89, 22.21, -3377.4],
        [2105.97, 21.55, -3377.96, 2109.42, 22.87, -3373.28, 2110.89, 22.21, -3377.4],
        [2109.42, 22.87, -3373.28, 2115.17, 22.87, -3376.47, 2110.89, 22.21, -3377.4],
        [2110.89, 22.21, -3377.4, 2115.17, 22.87, -3376.47, 2113.77, 22.21, -3379],
        [2114.43, 22.21, -3379.36, 2113.77, 22.21, -3379, 2115.83, 22.87, -3376.84],
        [2113.77, 22.21, -3379, 2115.17, 22.87, -3376.47, 2115.83, 22.87, -3376.84],
        [2115.83, 22.87, -3376.84, 2115.17, 22.87, -3376.47, 2118.69, 21.55, -3371.68],
        [2118.69, 21.55, -3371.68, 2115.17, 22.87, -3376.47, 2111.63, 21.55, -3367.76],
        [2115.17, 22.87, -3376.47, 2109.42, 22.87, -3373.28, 2111.63, 21.55, -3367.76],
        [2109.42, 22.87, -3373.28, 2108.77, 22.87, -3372.92, 2111.63, 21.55, -3367.76],
        [2109.13, 21.73, -3378.86, 2105.97, 21.55, -3377.96, 2109.14, 21.73, -3378.85]
      ]
    }],
    outline: [[2106.99, -3377.67], [2111.92, -3368.78], [2117.67, -3371.97], [2114.42, -3377.83], [2116.07, -3378.75], [2114.4, -3381.77]],
    balconies: [
      { on: [[2106.99, -3377.67], [2111.92, -3368.78]], s0: 0.5, s1: 9.5, floors: [16.69, 19.34], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[2117.67, -3371.97], [2114.42, -3377.83]], s: 3.35, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2113.82, -3380.05, 24.74]]
  },
  {
    // A house of three storeys on the Höhwaldstrasse under stepped dark saddle roofs (batches 11, 10 and 5 of
    // 11/1761/1040). No photograph shows it (Mapillary has no street views of the Höhwaldstrasse; the web search for the
    // street's houses found holiday chalets whose place it does not name): cream render, brown shutters, larch on its top
    // storey and timber balconies to the lake are guessed.
    id: 'w116881141', name: 'the house at Höhwaldstrasse 12',
    exclude: [{ x: 2135.1, z: -3363.3, r: 3 }, { x: 2139.5, z: -3356.3, r: 3 }, { x: 2142.8, z: -3348.5, r: 3 }],
    floor: 15.99, storey: 3.03, base: 14.94, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 22.05, colour: C.larch },
    parts: [
      { ring: [[2132.42, -3355.87], [2128.34, -3364.62], [2133.13, -3367.26], [2132.57, -3368.28], [2136.91, -3370.68], [2141.69, -3362.03], [2145.5, -3357.6], [2147.05, -3358.4], [2148.25, -3357.2], [2145.49, -3353.79], [2149.71, -3350.38], [2144.76, -3344.25], [2138.24, -3349.5], [2136.25, -3349.6], [2132.6, -3353.35]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2142.49, 24.91, -3360.75, 2143.67, 24.89, -3361.54, 2141.97, 25.2, -3361.29],
        [2141.97, 25.2, -3361.29, 2143.67, 24.89, -3361.54, 2141.43, 25.59, -3361.85],
        [2141.1, 25.83, -3362.2, 2141.43, 25.59, -3361.85, 2141.19, 25.88, -3362.35],
        [2141.43, 25.59, -3361.85, 2143.67, 24.89, -3361.54, 2141.19, 25.88, -3362.35],
        [2143.67, 24.89, -3361.54, 2141.13, 27.61, -3366.14, 2141.19, 25.88, -3362.35],
        [2141.13, 27.61, -3366.14, 2139.82, 27.61, -3365.41, 2141.19, 25.88, -3362.35],
        [2141.19, 25.88, -3362.35, 2139.82, 27.61, -3365.41, 2139.13, 25.72, -3360.87],
        [2139.82, 27.61, -3365.41, 2130.2, 27.61, -3360.09, 2139.13, 25.72, -3360.87],
        [2130.2, 27.61, -3360.09, 2130.45, 27.32, -3359.59, 2139.13, 25.72, -3360.87],
        [2139.13, 25.72, -3360.87, 2130.45, 27.32, -3359.59, 2135.77, 25.61, -3358.1],
        [2135.77, 25.61, -3358.1, 2130.45, 27.32, -3359.59, 2133.21, 25.52, -3355.98],
        [2133.25, 25.49, -3355.9, 2133.21, 25.52, -3355.98, 2132.7, 25.46, -3355.4],
        [2133.21, 25.52, -3355.98, 2130.45, 27.32, -3359.59, 2132.7, 25.46, -3355.4],
        [2132.64, 25.09, -3354.22, 2132.7, 25.46, -3355.4, 2131.86, 25.11, -3353.7],
        [2131.86, 25.11, -3353.7, 2132.7, 25.46, -3355.4, 2128.88, 27.61, -3359.36],
        [2132.7, 25.46, -3355.4, 2130.45, 27.32, -3359.59, 2128.88, 27.61, -3359.36],
        [2130.45, 27.32, -3359.59, 2130.2, 27.61, -3360.09, 2128.88, 27.61, -3359.36],
        [2128.88, 27.61, -3359.36, 2130.2, 27.61, -3360.09, 2126.44, 25.31, -3365.28],
        [2126.44, 25.31, -3365.28, 2130.2, 27.61, -3360.09, 2131.09, 25.31, -3367.85],
        [2130.2, 27.61, -3360.09, 2139.82, 27.61, -3365.41, 2131.09, 25.31, -3367.85],
        [2130.53, 24.89, -3368.86, 2131.09, 25.31, -3367.85, 2137.49, 24.89, -3372.72],
        [2131.09, 25.31, -3367.85, 2139.82, 27.61, -3365.41, 2137.49, 24.89, -3372.72],
        [2139.82, 27.61, -3365.41, 2141.13, 27.61, -3366.14, 2137.49, 24.89, -3372.72],
        [2147.68, 25.2, -3353.72, 2146.89, 25.64, -3354.59, 2146.7, 25.2, -3352.81],
        [2146.7, 25.2, -3352.81, 2146.89, 25.64, -3354.59, 2145.49, 25.78, -3353.79],
        [2145.49, 25.78, -3353.79, 2146.89, 25.64, -3354.59, 2145.21, 25.91, -3354.01],
        [2146.89, 25.64, -3354.59, 2143.34, 28.01, -3359.86, 2145.21, 25.91, -3354.01],
        [2145.21, 25.91, -3354.01, 2143.34, 28.01, -3359.86, 2140.1, 27.22, -3354.04],
        [2143.34, 28.01, -3359.86, 2134.33, 28.01, -3351.57, 2140.1, 27.22, -3354.04],
        [2140.1, 27.22, -3354.04, 2134.33, 28.01, -3351.57, 2139.8, 25.97, -3349.25],
        [2140.83, 25.2, -3347.42, 2139.73, 25.73, -3348.3, 2139.8, 25.2, -3346.47],
        [2139.8, 25.2, -3346.47, 2139.73, 25.73, -3348.3, 2138.16, 26.02, -3347.93],
        [2139.73, 25.73, -3348.3, 2139.8, 25.97, -3349.25, 2138.16, 26.02, -3347.93],
        [2139.8, 25.97, -3349.25, 2134.33, 28.01, -3351.57, 2138.16, 26.02, -3347.93],
        [2138.16, 26.02, -3347.93, 2134.33, 28.01, -3351.57, 2136.49, 26.02, -3346.39],
        [2136.49, 26.02, -3346.39, 2134.33, 28.01, -3351.57, 2132.92, 28.01, -3350.27],
        [2131.84, 25.2, -3356.96, 2129.09, 25.2, -3354.43, 2131.85, 25.21, -3356.94],
        [2131.85, 25.21, -3356.94, 2129.09, 25.2, -3354.43, 2132.42, 25.79, -3355.87],
        [2129.09, 25.2, -3354.43, 2132.92, 28.01, -3350.27, 2132.42, 25.79, -3355.87],
        [2132.92, 28.01, -3350.27, 2134.33, 28.01, -3351.57, 2132.42, 25.79, -3355.87],
        [2132.42, 25.79, -3355.87, 2134.33, 28.01, -3351.57, 2133.04, 25.85, -3356.28],
        [2133.04, 25.85, -3356.28, 2134.33, 28.01, -3351.57, 2135.77, 26.11, -3358.1],
        [2134.33, 28.01, -3351.57, 2143.34, 28.01, -3359.86, 2135.77, 26.11, -3358.1],
        [2135.77, 26.11, -3358.1, 2143.34, 28.01, -3359.86, 2139.13, 26.22, -3360.87],
        [2139.13, 26.22, -3360.87, 2143.34, 28.01, -3359.86, 2141.19, 26.37, -3362.35],
        [2141.19, 26.37, -3362.35, 2143.34, 28.01, -3359.86, 2141.42, 26.39, -3362.52],
        [2140.23, 25.2, -3364.67, 2140.28, 25.25, -3364.58, 2141.77, 25.2, -3366.09],
        [2140.28, 25.25, -3364.58, 2141.36, 26.33, -3362.63, 2141.77, 25.2, -3366.09],
        [2141.77, 25.2, -3366.09, 2141.36, 26.33, -3362.63, 2145.59, 28.01, -3361.93],
        [2141.36, 26.33, -3362.63, 2141.42, 26.39, -3362.52, 2145.59, 28.01, -3361.93],
        [2141.42, 26.39, -3362.52, 2143.34, 28.01, -3359.86, 2145.59, 28.01, -3361.93],
        [2145.59, 28.01, -3361.93, 2143.34, 28.01, -3359.86, 2149.85, 25.64, -3357.31],
        [2143.34, 28.01, -3359.86, 2146.89, 25.64, -3354.59, 2149.85, 25.64, -3357.31],
        [2138.8, 26.03, -3350.05, 2138.3, 25.79, -3349.5, 2139.8, 26.03, -3349.25],
        [2139.8, 26.03, -3349.25, 2147.71, 27.27, -3347.9, 2140.1, 27.27, -3354.04],
        [2140.1, 27.27, -3354.04, 2147.71, 27.27, -3347.9, 2145.21, 25.96, -3354.01],
        [2145.21, 25.96, -3354.01, 2147.71, 27.27, -3347.9, 2145.7, 25.84, -3354.01],
        [2146.45, 25.35, -3354.94, 2145.7, 25.84, -3354.01, 2151.82, 25.35, -3350.61],
        [2145.7, 25.84, -3354.01, 2147.71, 27.27, -3347.9, 2151.82, 25.35, -3350.61],
        [2151.82, 25.35, -3350.61, 2147.71, 27.27, -3347.9, 2148.88, 27.27, -3346.96],
        [2148.88, 27.27, -3346.96, 2147.71, 27.27, -3347.9, 2144.99, 25.3, -3342.14],
        [2147.71, 27.27, -3347.9, 2139.8, 26.03, -3349.25, 2144.99, 25.3, -3342.14],
        [2139.8, 26.03, -3349.25, 2138.24, 25.78, -3349.5, 2144.99, 25.3, -3342.14],
        [2138.24, 25.78, -3349.5, 2136.25, 25.4, -3349.6, 2144.99, 25.3, -3342.14],
        [2144.99, 25.3, -3342.14, 2136.25, 25.4, -3349.6, 2133.56, 25.3, -3351.35],
        [2134.01, 25.3, -3351.9, 2133.56, 25.3, -3351.35, 2134.09, 25.52, -3351.82],
        [2133.56, 25.3, -3351.35, 2136.25, 25.4, -3349.6, 2134.09, 25.52, -3351.82]
      ]
    }],
    outline: [[2132.42, -3355.87], [2128.34, -3364.62], [2133.13, -3367.26], [2132.57, -3368.28], [2136.91, -3370.68], [2141.69, -3362.03], [2145.5, -3357.6], [2147.05, -3358.4], [2148.25, -3357.2], [2145.49, -3353.79], [2149.71, -3350.38], [2144.76, -3344.25], [2138.24, -3349.5], [2136.25, -3349.6], [2132.6, -3353.35]],
    balconies: [
      { on: [[2132.6, -3353.35], [2136.25, -3349.6]], s0: 0.5, s1: 4.5, floors: [19.02, 22.05], depth: 1.4, rail: 'timber' },
      { on: [[2138.24, -3349.5], [2144.76, -3344.25]], s0: 0.5, s1: 7.75, floors: [19.02, 22.05], depth: 1.4, rail: 'timber' },
      { on: [[2128.34, -3364.62], [2132.42, -3355.87]], s0: 0.5, s1: 9, floors: [19.02, 22.05], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[2145.5, -3357.6], [2141.69, -3362.03]], s: 2.92, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2137.96, -3353.69, 28.91]]
  },
  {
    // A family house of two storeys over a basement on the Höhwaldstrasse's upper loop under a dark saddle roof (batch 14
    // of 11/1762/1040). No photograph shows it (Mapillary has no street views of the Höhwaldstrasse; the web search for
    // the street's houses found holiday chalets whose place it does not name): white render, brown shutters, a top storey
    // of dark logs and timber balconies are guessed.
    id: 'w116881215', name: 'the house at Höhwaldstrasse 25',
    exclude: [{ x: 2189.1, z: -3416.6, r: 3 }],
    floor: 25.89, storey: 3.25, base: 24.84, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 32.39, colour: C.logs },
    parts: [
      { ring: [[2190.77, -3409.15], [2196.63, -3416.13], [2187.35, -3423.9], [2181.49, -3416.92]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2187.16, 35.46, -3426.02, 2191.49, 38.37, -3420.43, 2192.46, 38.37, -3421.58],
        [2192.46, 38.37, -3421.58, 2191.49, 38.37, -3420.43, 2198.74, 35.46, -3416.31],
        [2191.49, 38.37, -3420.43, 2185.64, 38.37, -3413.45, 2198.74, 35.46, -3416.31],
        [2198.74, 35.46, -3416.31, 2185.64, 38.37, -3413.45, 2190.96, 35.46, -3407.03],
        [2190.96, 35.46, -3407.03, 2185.64, 38.37, -3413.45, 2184.68, 38.37, -3412.3],
        [2184.68, 38.37, -3412.3, 2185.64, 38.37, -3413.45, 2179.38, 35.46, -3416.74],
        [2185.64, 38.37, -3413.45, 2191.49, 38.37, -3420.43, 2179.38, 35.46, -3416.74],
        [2191.49, 38.37, -3420.43, 2187.16, 35.46, -3426.02, 2179.38, 35.46, -3416.74]
      ]
    }],
    outline: [[2190.77, -3409.15], [2196.63, -3416.13], [2187.35, -3423.9], [2181.49, -3416.92]],
    balconies: [
      { on: [[2181.49, -3416.92], [2190.77, -3409.15]], s0: 0.5, s1: 11.5, floors: [29.14, 32.39], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[2190.77, -3409.15], [2196.63, -3416.13]], s: 4.56, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2189.05, -3418.91, 39.27]]
  },
  {
    // A family house of 1969 (three storeys) on the Höhwaldstrasse under a dark saddle roof (batch 2 of 11/1762/1040), its
    // garage north-east of it under a low roof of its own (batch 3), which OpenStreetMap has as w1528049844. No photograph
    // shows it (Mapillary has no street views of the Höhwaldstrasse; the web search for the street's houses found holiday
    // chalets whose place it does not name): white render, green shutters, larch on its top storey, timber balconies and
    // the garage's door are guessed.
    id: 'w116881239', name: 'the house at Höhwaldstrasse 17',
    exclude: [{ x: 2243.3, z: -3377.4, r: 3 }, { x: 2240.4, z: -3384.1, r: 3 }],
    floor: 18.25, storey: 2.83, base: 17.2, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1528049844'],
    timber: { from: 23.91, colour: C.larch },
    parts: [
      { ring: [[2240.85, -3377.74], [2243.39, -3374.57], [2247.18, -3377.6], [2244.64, -3380.77]], roof: 0 },
      { ring: [[2246.99, -3382.65], [2240.4, -3390.87], [2233.76, -3385.56], [2240.34, -3377.33]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2245.25, 24.98, -3381.2, 2244.67, 24.98, -3380.73, 2248.23, 23.79, -3377.48],
        [2248.23, 23.79, -3377.48, 2244.67, 24.98, -3380.73, 2243.27, 23.79, -3373.51],
        [2244.67, 24.98, -3380.73, 2240.88, 24.98, -3377.7, 2243.27, 23.79, -3373.51],
        [2243.27, 23.79, -3373.51, 2240.88, 24.98, -3377.7, 2240.29, 24.98, -3377.23],
        [2240.88, 24.98, -3377.7, 2240.34, 24.97, -3377.33, 2240.29, 24.98, -3377.23],
        [2240.29, 24.98, -3377.23, 2240.34, 24.97, -3377.33, 2238.33, 23.79, -3379.69],
        [2238.33, 23.79, -3379.69, 2240.34, 24.97, -3377.33, 2238.4, 23.79, -3379.75],
        [2240.34, 24.97, -3377.33, 2240.88, 24.98, -3377.7, 2240.85, 24.97, -3377.74],
        [2240.88, 24.98, -3377.7, 2244.67, 24.98, -3380.73, 2240.85, 24.97, -3377.74],
        [2240.85, 24.97, -3377.74, 2244.67, 24.98, -3380.73, 2244.64, 24.97, -3380.77],
        [2244.64, 24.97, -3380.77, 2244.67, 24.98, -3380.73, 2245.22, 24.97, -3381.24],
        [2245.22, 24.97, -3381.24, 2244.67, 24.98, -3380.73, 2245.25, 24.98, -3381.2]
      ]
    }, {
      skin: 'roof',
      tris: [
        [2244.2, 29.22, -3387.33, 2243.61, 29.22, -3386.87, 2248.04, 26.8, -3382.53],
        [2243.61, 29.22, -3386.87, 2236.96, 29.22, -3381.55, 2248.04, 26.8, -3382.53],
        [2248.04, 26.8, -3382.53, 2236.96, 29.22, -3381.55, 2240.22, 26.8, -3376.28],
        [2240.22, 26.8, -3376.28, 2236.96, 29.22, -3381.55, 2236.38, 29.22, -3381.08],
        [2236.38, 29.22, -3381.08, 2236.96, 29.22, -3381.55, 2232.71, 26.78, -3385.67],
        [2232.71, 26.78, -3385.67, 2236.96, 29.22, -3381.55, 2240.52, 26.78, -3391.92],
        [2236.96, 29.22, -3381.55, 2243.61, 29.22, -3386.87, 2240.52, 26.78, -3391.92],
        [2243.61, 29.22, -3386.87, 2244.2, 29.22, -3387.33, 2240.52, 26.78, -3391.92]
      ]
    }],
    outline: [[2246.99, -3382.65], [2240.4, -3390.87], [2233.76, -3385.56], [2240.34, -3377.33], [2240.85, -3377.74], [2243.39, -3374.57], [2247.18, -3377.6], [2244.64, -3380.77]],
    balconies: [
      { on: [[2240.85, -3377.74], [2243.39, -3374.57]], s0: 0.5, s1: 3.5, floors: [21.08], depth: 1.3, rail: 'timber' },
      { on: [[2233.76, -3385.56], [2240.34, -3377.33]], s0: 0.5, s1: 10, floors: [21.08, 23.91], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[2243.39, -3374.57], [2247.18, -3377.6]], s: 2.43, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[2247.18, -3377.6], [2244.64, -3380.77]], s: 2.03, w: 2.5, colour: [0.2, 0.1, 0.05], garage: true }
    ],
    chimneys: [[2242.58, -3377.94, 25.88]]
  },
  {
    // A family house of two storeys on the Höhwaldstrasse under a dark saddle roof (batch 1 of 11/1762/1041). No
    // photograph shows it (Mapillary has no street views of the Höhwaldstrasse; the web search for the street's houses
    // found holiday chalets whose place it does not name): cream render, green shutters, a top storey of dark logs and a
    // timber balcony are guessed.
    id: 'w116881188', name: 'the house at Höhwaldstrasse 29',
    exclude: [{ x: 2245.6, z: -3459, r: 3 }],
    floor: 27.71, storey: 2.82, base: 26.66, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 30.53, colour: C.logs },
    parts: [
      { ring: [[2247.77, -3451.64], [2252.39, -3455.51], [2243.35, -3466.3], [2238.73, -3462.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2241.38, 37.07, -3457.72, 2242.14, 37.07, -3458.36, 2237.32, 34.59, -3462.55],
        [2242.14, 37.07, -3458.36, 2246.76, 37.07, -3462.23, 2237.32, 34.59, -3462.55],
        [2237.32, 34.59, -3462.55, 2246.76, 37.07, -3462.23, 2243.47, 34.59, -3467.71],
        [2243.47, 34.59, -3467.71, 2246.76, 37.07, -3462.23, 2247.53, 37.07, -3462.87],
        [2247.53, 37.07, -3462.87, 2246.76, 37.07, -3462.23, 2253.8, 33.32, -3455.39],
        [2253.8, 33.32, -3455.39, 2246.76, 37.07, -3462.23, 2247.65, 33.32, -3450.23],
        [2246.76, 37.07, -3462.23, 2242.14, 37.07, -3458.36, 2247.65, 33.32, -3450.23],
        [2242.14, 37.07, -3458.36, 2241.38, 37.07, -3457.72, 2247.65, 33.32, -3450.23]
      ]
    }],
    outline: [[2247.77, -3451.64], [2252.39, -3455.51], [2243.35, -3466.3], [2238.73, -3462.43]],
    balconies: [
      { on: [[2238.73, -3462.43], [2247.77, -3451.64]], s0: 0.5, s1: 13.5, floors: [30.53], depth: 1.3, rail: 'timber' },
      { on: [[2238.73, -3462.43], [2247.77, -3451.64]], s0: 2.25, s1: 8.5, floors: [33.35], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[2247.77, -3451.64], [2252.39, -3455.51]], s: 3.01, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2244.11, -3458.83, 37.97]]
  },
  {
    // The house Heuel (two storeys) on the Höhwaldstrasse under a dark saddle roof (batch 15 of 11/1762/1040). No
    // photograph shows it (Mapillary has no street views of the Höhwaldstrasse; the web search for the street's houses
    // found holiday chalets whose place it does not name): the web search found a chalet of white render under brown
    // timber upper storeys with an arched opening for the street's name (unsure which house it is); white render, brown
    // shutters, larch on its top storey and timber balconies are taken from it.
    id: 'w116881178', name: 'Heuel (Höhwaldstrasse 31)',
    exclude: [{ x: 2263.7, z: -3439, r: 3 }],
    floor: 24.98, storey: 2.65, base: 23.93, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 27.63, colour: C.larch },
    parts: [
      { ring: [[2266.9, -3430.34], [2269.59, -3432.57], [2268.15, -3434.3], [2270.69, -3436.48], [2261.37, -3447.67], [2256.53, -3443.64]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2266.3, 30.57, -3429.88, 2260.02, 34.78, -3439.16, 2259.44, 34.78, -3438.68],
        [2259.44, 34.78, -3438.68, 2260.02, 34.78, -3439.16, 2255.49, 32.19, -3443.75],
        [2260.02, 34.78, -3439.16, 2265, 34.78, -3443.31, 2255.49, 32.19, -3443.75],
        [2255.49, 32.19, -3443.75, 2265, 34.78, -3443.31, 2261.47, 32.19, -3448.73],
        [2261.47, 32.19, -3448.73, 2265, 34.78, -3443.31, 2265.58, 34.78, -3443.79],
        [2265.58, 34.78, -3443.79, 2265, 34.78, -3443.31, 2271.75, 31.14, -3436.39],
        [2271.75, 31.14, -3436.39, 2265, 34.78, -3443.31, 2269.2, 31.13, -3434.21],
        [2265, 34.78, -3443.31, 2260.02, 34.78, -3439.16, 2269.2, 31.13, -3434.21],
        [2260.02, 34.78, -3439.16, 2266.3, 30.57, -3429.88, 2269.2, 31.13, -3434.21],
        [2269.2, 31.13, -3434.21, 2266.3, 30.57, -3429.88, 2270.65, 30.27, -3432.47],
        [2270.65, 30.27, -3432.47, 2266.3, 30.57, -3429.88, 2266.81, 30.27, -3429.27]
      ]
    }],
    outline: [[2266.9, -3430.34], [2269.59, -3432.57], [2268.15, -3434.3], [2270.69, -3436.48], [2261.37, -3447.67], [2256.53, -3443.64]],
    balconies: [
      { on: [[2256.53, -3443.64], [2266.9, -3430.34]], s0: 0.5, s1: 16.25, floors: [27.63], depth: 1.3, rail: 'carved' },
      { on: [[2256.53, -3443.64], [2266.9, -3430.34]], s0: 0.75, s1: 11, floors: [30.28], depth: 1.3, rail: 'carved' }
    ],
    doors: [
      { on: [[2270.69, -3436.48], [2261.37, -3447.67]], s: 7.28, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2262.16, -3439.78, 35.68]]
  },
  {
    // The house of flats Colonia of 1965 (three storeys) on the slope below the Höhwaldstrasse under a dark saddle roof
    // (batch 17 of 11/1762/1040), its flat-roofed annex south of it apart. No photograph shows it (Mapillary has no street
    // views of the Höhwaldstrasse; the web search for the street's houses found holiday chalets whose place it does not
    // name): white render, brown shutters, larch on its top storey and timber balconies are guessed.
    id: 'w329953507', name: 'Haus Colonia (Höhwaldstrasse 30)',
    exclude: [{ x: 2268.1, z: -3359.9, r: 3 }],
    floor: 18.49, storey: 3.07, base: 17.44, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 24.63, colour: C.larch },
    parts: [
      { ring: [[2275.71, -3358.83], [2269.15, -3352.22], [2260.44, -3360.88], [2267, -3367.48]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2272.49, 30.97, -3362.03, 2265.93, 30.97, -3355.42, 2269.16, 27.51, -3350.1],
        [2269.16, 27.51, -3350.1, 2265.93, 30.97, -3355.42, 2264.87, 30.97, -3354.36],
        [2264.87, 30.97, -3354.36, 2265.93, 30.97, -3355.42, 2258.32, 27.49, -3360.87],
        [2265.93, 30.97, -3355.42, 2272.49, 30.97, -3362.03, 2258.32, 27.49, -3360.87],
        [2258.32, 27.49, -3360.87, 2272.49, 30.97, -3362.03, 2267, 27.49, -3369.6],
        [2267, 27.49, -3369.6, 2272.49, 30.97, -3362.03, 2273.55, 30.97, -3363.09],
        [2273.55, 30.97, -3363.09, 2272.49, 30.97, -3362.03, 2277.84, 27.51, -3358.83],
        [2272.49, 30.97, -3362.03, 2269.16, 27.51, -3350.1, 2277.84, 27.51, -3358.83]
      ]
    }],
    outline: [[2275.71, -3358.83], [2269.15, -3352.22], [2260.44, -3360.88], [2267, -3367.48]],
    balconies: [
      { on: [[2260.44, -3360.88], [2269.15, -3352.22]], s0: 0.5, s1: 8.5, floors: [21.56], depth: 1.4, rail: 'timber' },
      { on: [[2260.44, -3360.88], [2269.15, -3352.22]], s0: 0.5, s1: 11.75, floors: [24.63], depth: 1.4, rail: 'timber' },
      { on: [[2260.44, -3360.88], [2269.15, -3352.22]], s0: 5.75, s1: 9, floors: [27.7], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[2267, -3367.48], [2260.44, -3360.88]], s: 4.65, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2268.55, -3356.78, 31.87]]
  },
  {
    // The flat-roofed annex of Haus Colonia (top 25.2; batch 8 of 11/1762/1040) south of it on the slope, a terrace on it.
    // No photograph shows it (Mapillary has no street views of the Höhwaldstrasse; the web search for the street's houses
    // found holiday chalets whose place it does not name): white render, a garage door to the downhill side and a timber
    // railing round the terrace are guessed (one garage door: its downhill wall is short).
    id: 'w1528049843', name: 'the annex of Haus Colonia (Höhwaldstrasse 30)',
    exclude: [{ x: 2271.3, z: -3369.3, r: 3 }],
    floor: 19.46, storey: 2.71, base: 18.41, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 22.17,
    parts: [
      { ring: [[2271.54, -3362.98], [2274.25, -3365.71], [2275.22, -3364.74], [2277.8, -3367.34], [2269.63, -3375.46], [2267.01, -3372.83], [2268.93, -3370.92], [2264.86, -3366.83], [2265.61, -3366.08], [2267, -3367.48]], top: 25.17, railing: [0.13, 0.068, 0.036] }
    ],
    roofs: [],
    outline: [[2271.54, -3362.98], [2274.25, -3365.71], [2275.22, -3364.74], [2277.8, -3367.34], [2269.63, -3375.46], [2267.01, -3372.83], [2268.93, -3370.92], [2264.86, -3366.83], [2265.61, -3366.08], [2267, -3367.48]],
    cornice: { out: 0.2, thick: 0.25, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[2269.63, -3375.46], [2267.01, -3372.83]], s: 1.86, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A hut of 1930 above Haus Colonia in the meadows under a grey saddle roof (batch 3 of 11/1762/1038). No photograph
    // shows it (Mapillary has no street views of the Höhwaldstrasse; the web search for the street's houses found holiday
    // chalets whose place it does not name): dark boards on a rubble foot and a door are guessed.
    id: 'w116881173', name: 'the hut at Höhwaldstrasse 30.1',
    exclude: [{ x: 2278.5, z: -3218.9, r: 3 }],
    floor: 26, storey: 3.18, base: 24.95, colour: C.barn, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 29.18, colour: C.barn },
    winUpTo: 29.18,
    parts: [
      { ring: [[2282.6, -3221], [2276.54, -3223.03], [2274.4, -3216.64], [2280.46, -3214.61]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2281.51, 34.02, -3217.74, 2275.45, 34.02, -3219.77, 2273.45, 32.44, -3216.17],
        [2273.45, 32.44, -3216.17, 2275.45, 34.02, -3219.77, 2274.74, 34.02, -3220.01],
        [2274.74, 34.02, -3220.01, 2275.45, 34.02, -3219.77, 2276.06, 32.81, -3223.97],
        [2276.06, 32.81, -3223.97, 2275.45, 34.02, -3219.77, 2283.55, 32.81, -3221.48],
        [2275.45, 34.02, -3219.77, 2281.51, 34.02, -3217.74, 2283.55, 32.81, -3221.48],
        [2283.55, 32.81, -3221.48, 2281.51, 34.02, -3217.74, 2282.22, 34.02, -3217.51],
        [2282.22, 34.02, -3217.51, 2281.51, 34.02, -3217.74, 2280.94, 32.44, -3213.67],
        [2281.51, 34.02, -3217.74, 2273.45, 32.44, -3216.17, 2280.94, 32.44, -3213.67]
      ]
    }],
    outline: [[2282.6, -3221], [2276.54, -3223.03], [2274.4, -3216.64], [2280.46, -3214.61]],
    doors: [
      { on: [[2276.54, -3223.03], [2274.4, -3216.64]], s: 3.37, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An old stable of 1900 high in the meadows above the Höhwaldstrasse under a grey saddle roof (batch 0 of
    // 11/1762/1038). No photograph shows it (Mapillary has no street views of the Höhwaldstrasse; the web search for the
    // street's houses found holiday chalets whose place it does not name): dark boards over a rubble foot and a hay door
    // are guessed.
    id: 'w116881203', name: 'the stable at Höhwaldstrasse 30.2',
    exclude: [{ x: 2285.8, z: -3146.9, r: 3 }],
    floor: 21.37, storey: 3.3, base: 20.32, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 24.67, colour: C.barn },
    winUpTo: 24.67,
    parts: [
      { ring: [[2285.44, -3140.24], [2290.35, -3142.06], [2286.07, -3153.57], [2281.17, -3151.75]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2288.92, 30.95, -3148.07, 2288.21, 30.95, -3147.81, 2291.31, 28.34, -3141.62],
        [2288.21, 30.95, -3147.81, 2283.31, 30.95, -3145.99, 2291.31, 28.34, -3141.62],
        [2291.31, 28.34, -3141.62, 2283.31, 30.95, -3145.99, 2285, 28.34, -3139.28],
        [2285, 28.34, -3139.28, 2283.31, 30.95, -3145.99, 2282.6, 30.95, -3145.73],
        [2282.6, 30.95, -3145.73, 2283.31, 30.95, -3145.99, 2280.21, 28.38, -3152.2],
        [2280.21, 28.38, -3152.2, 2283.31, 30.95, -3145.99, 2286.52, 28.38, -3154.54],
        [2283.31, 30.95, -3145.99, 2288.21, 30.95, -3147.81, 2286.52, 28.38, -3154.54],
        [2288.21, 30.95, -3147.81, 2288.92, 30.95, -3148.07, 2286.52, 28.38, -3154.54]
      ]
    }],
    outline: [[2285.44, -3140.24], [2290.35, -3142.06], [2286.07, -3153.57], [2281.17, -3151.75]],
    doors: [
      { on: [[2286.07, -3153.57], [2281.17, -3151.75]], s: 2.61, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[2290.35, -3142.06], [2286.07, -3153.57]], s: 6.14, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A double house of 1998 (two storeys each) on the Höhwaldstrasse under one dark saddle roof (batch 2 of
    // 11/1762/1041); OpenStreetMap draws 33 apart as w1528049841: its walls are the house's. No photograph shows it
    // (Mapillary has no street views of the Höhwaldstrasse; the web search for the street's houses found holiday chalets
    // whose place it does not name): white render, dark frames, an upper storey of fresh larch and timber balconies to the
    // lake are guessed.
    id: 'w116881183', name: 'the houses at Höhwaldstrasse 33 and 33a',
    exclude: [{ x: 2290.3, z: -3472.8, r: 3 }],
    floor: 27.25, storey: 3.03, base: 26.2, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w1528049841'],
    timber: { from: 33.31, colour: C.freshLarch },
    parts: [
      { ring: [[2290.45, -3462.17], [2300.51, -3470.04], [2290.15, -3483.28], [2280.09, -3475.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [2296.21, 39.86, -3477.16, 2295.42, 39.86, -3476.54, 2301.91, 36.44, -3469.87],
        [2295.42, 39.86, -3476.54, 2285.36, 39.86, -3468.67, 2301.91, 36.44, -3469.87],
        [2301.91, 36.44, -3469.87, 2285.36, 39.86, -3468.67, 2290.28, 36.44, -3460.77],
        [2290.28, 36.44, -3460.77, 2285.36, 39.86, -3468.67, 2284.57, 39.86, -3468.06],
        [2284.57, 39.86, -3468.06, 2285.36, 39.86, -3468.67, 2278.69, 36.34, -3475.58],
        [2285.36, 39.86, -3468.67, 2295.42, 39.86, -3476.54, 2278.69, 36.34, -3475.58],
        [2278.69, 36.34, -3475.58, 2295.42, 39.86, -3476.54, 2290.32, 36.35, -3484.68],
        [2295.42, 39.86, -3476.54, 2296.21, 39.86, -3477.16, 2290.32, 36.35, -3484.68]
      ]
    }],
    outline: [[2290.45, -3462.17], [2300.51, -3470.04], [2290.15, -3483.28], [2280.09, -3475.41]],
    balconies: [
      { on: [[2280.09, -3475.41], [2290.45, -3462.17]], s0: 0.5, s1: 16.25, floors: [30.28, 33.31], depth: 1.5, rail: 'timberLight' },
      { on: [[2280.09, -3475.41], [2290.45, -3462.17]], s0: 5.75, s1: 11.25, floors: [36.34], depth: 1.5, rail: 'timberLight' }
    ],
    doors: [
      { on: [[2280.09, -3475.41], [2290.45, -3462.17]], s: 8.41, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[2291.58, -3474.68, 40.76]]
  },
  {
    // A large barn of 2006 in the meadows of the Flüela valley east of Davos Dorf (22 × 10 m, batch 2 of 11/1764/1022);
    // the survey has it as a block 10 m high, the roof built as a low saddle along its length with its ridge at the
    // block's top. No photograph shows it (Mapillary has no views off the Flüelapassstrasse's farm tracks; the web search
    // for the address found the Flüela pass's hospice and new chalets elsewhere): dark boards over a rendered stable
    // floor, a row of small windows and its hay doors are guessed, as the valley's barns.
    id: 'w177950809', name: 'the barn at Flüelapassstrasse 2.2',
    exclude: [{ x: 2625.1, z: -1453.2, r: 3 }],
    floor: 66.74, storey: 2.65, base: 65.69, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 69.39, colour: C.barn },
    winUpTo: 69.39,
    parts: [
      { ring: [[2614.98, -1445.86], [2637.3, -1450.85], [2635.13, -1460.55], [2612.81, -1455.56]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2612.09, 74.13, -1456.01, 2635.59, 74.13, -1461.27, 2636.8, 77.04, -1455.83],
        [2612.09, 74.13, -1456.01, 2636.8, 77.04, -1455.83, 2613.31, 77.04, -1450.58],
        [2638.02, 74.13, -1450.4, 2614.52, 74.13, -1445.14, 2613.31, 77.04, -1450.58],
        [2638.02, 74.13, -1450.4, 2613.31, 77.04, -1450.58, 2636.8, 77.04, -1455.83]
      ]
    }],
    outline: [[2614.98, -1445.86], [2637.3, -1450.85], [2635.13, -1460.55], [2612.81, -1455.56]],
    doors: [
      { on: [[2635.13, -1460.55], [2612.81, -1455.56]], s: 11.44, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[2614.98, -1445.86], [2637.3, -1450.85]], s: 11.44, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A large barn of 1960 in the meadows of the Flüela valley east of Davos Dorf (22 × 10 m, batch 1 of 11/1764/1022);
    // the survey has it as a block 10 m high, the roof built as a low saddle along its length with its ridge at the
    // block's top. No photograph shows it (Mapillary has no views off the Flüelapassstrasse's farm tracks; the web search
    // for the address found the Flüela pass's hospice and new chalets elsewhere): dark boards over a rendered stable
    // floor, a row of small windows and its hay doors are guessed, as the valley's barns.
    id: 'w1204913842', name: 'the barn at Flüelapassstrasse 2.1',
    exclude: [{ x: 2633.4, z: -1492.5, r: 3 }],
    floor: 72.42, storey: 3.3, base: 71.37, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 75.72, colour: C.barn },
    winUpTo: 75.72,
    parts: [
      { ring: [[2641.84, -1483.4], [2645.77, -1492.58], [2624.92, -1501.51], [2620.99, -1492.33]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2642.15, 79.57, -1482.61, 2620.2, 79.57, -1492.02, 2622.4, 82.48, -1497.16],
        [2642.15, 79.57, -1482.61, 2622.4, 82.48, -1497.16, 2644.36, 82.48, -1487.75],
        [2624.61, 79.57, -1502.3, 2646.56, 79.57, -1492.89, 2644.36, 82.48, -1487.75],
        [2624.61, 79.57, -1502.3, 2644.36, 82.48, -1487.75, 2622.4, 82.48, -1497.16]
      ]
    }],
    outline: [[2641.84, -1483.4], [2645.77, -1492.58], [2624.92, -1501.51], [2620.99, -1492.33]],
    doors: [
      { on: [[2645.77, -1492.58], [2624.92, -1501.51]], s: 11.34, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[2620.99, -1492.33], [2641.84, -1483.4]], s: 11.34, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A large barn of 1960 in the meadows of the Flüela valley east of Davos Dorf (22 × 10 m, batch 0 of 11/1764/1022);
    // the survey has it as a block 10 m high, the roof built as a low saddle along its length with its ridge at the
    // block's top. No photograph shows it (Mapillary has no views off the Flüelapassstrasse's farm tracks; the web search
    // for the address found the Flüela pass's hospice and new chalets elsewhere): dark boards over a rendered stable
    // floor, a row of small windows and its hay doors are guessed, as the valley's barns.
    id: 'w611657327', name: 'the barn at Flüelapassstrasse 2.3',
    exclude: [{ x: 2714, z: -1455.2, r: 3 }],
    floor: 70.48, storey: 2.65, base: 69.43, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 73.13, colour: C.barn },
    winUpTo: 73.13,
    parts: [
      { ring: [[2701.91, -1453.07], [2723.86, -1448.04], [2725.96, -1457.21], [2704.02, -1462.25]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2703.56, 77.89, -1462.96, 2726.68, 77.89, -1457.66, 2725.5, 80.82, -1452.49],
        [2703.56, 77.89, -1462.96, 2725.5, 80.82, -1452.49, 2702.38, 80.82, -1457.79],
        [2724.31, 77.89, -1447.32, 2701.19, 77.89, -1452.62, 2702.38, 80.82, -1457.79],
        [2724.31, 77.89, -1447.32, 2702.38, 80.82, -1457.79, 2725.5, 80.82, -1452.49]
      ]
    }],
    outline: [[2701.91, -1453.07], [2723.86, -1448.04], [2725.96, -1457.21], [2704.02, -1462.25]],
    doors: [
      { on: [[2701.91, -1453.07], [2723.86, -1448.04]], s: 11.26, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A large barn of 1960 in the meadows of the Flüela valley east of Davos Dorf (22 × 10 m, batch 0 of 11/1765/1022);
    // the survey has it as a block 10 m high, the roof built as a low saddle along its length with its ridge at the
    // block's top. No photograph shows it (Mapillary has no views off the Flüelapassstrasse's farm tracks; the web search
    // for the address found the Flüela pass's hospice and new chalets elsewhere): dark boards over a rendered stable
    // floor, a row of small windows and its hay doors are guessed, as the valley's barns.
    id: 'w611657325', name: 'the barn at Flüelapassstrasse 2.4',
    exclude: [{ x: 2866.8, z: -1457.7, r: 3 }],
    floor: 72.64, storey: 2.65, base: 71.59, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 75.29, colour: C.barn },
    winUpTo: 75.29,
    parts: [
      { ring: [[2855.41, -1452.63], [2878.22, -1452.59], [2878.23, -1462.6], [2855.42, -1462.64]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2854.82, 80.16, -1463.24, 2878.83, 80.16, -1463.2, 2878.82, 83.07, -1457.59],
        [2854.82, 80.16, -1463.24, 2878.82, 83.07, -1457.59, 2854.82, 83.07, -1457.64],
        [2878.82, 80.16, -1451.99, 2854.81, 80.16, -1452.03, 2854.82, 83.07, -1457.64],
        [2878.82, 80.16, -1451.99, 2854.82, 83.07, -1457.64, 2878.82, 83.07, -1457.59]
      ]
    }],
    outline: [[2855.41, -1452.63], [2878.22, -1452.59], [2878.23, -1462.6], [2855.42, -1462.64]],
    doors: [
      { on: [[2855.41, -1452.63], [2878.22, -1452.59]], s: 11.41, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A large barn of 1960 in the meadows of the Flüela valley east of Davos Dorf (22 × 10 m, batch 0 of 11/1766/1022);
    // the survey has it as a block 10 m high, the roof built as a low saddle along its length with its ridge at the
    // block's top. No photograph shows it (Mapillary has no views off the Flüelapassstrasse's farm tracks; the web search
    // for the address found the Flüela pass's hospice and new chalets elsewhere): dark boards over a rendered stable
    // floor, a row of small windows and its hay doors are guessed, as the valley's barns.
    id: 'w1191841006', name: 'the barn at Flüelapassstrasse 2.5',
    exclude: [{ x: 2962.3, z: -1456.7, r: 3 }],
    floor: 76.33, storey: 2.65, base: 75.28, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 78.98, colour: C.barn },
    winUpTo: 78.98,
    parts: [
      { ring: [[2950.75, -1451.84], [2973.77, -1451.8], [2973.78, -1461.57], [2950.77, -1461.6]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [2950.17, 83.84, -1462.21, 2974.39, 83.84, -1462.17, 2974.38, 86.76, -1456.68],
        [2950.17, 83.84, -1462.21, 2974.38, 86.76, -1456.68, 2950.16, 86.76, -1456.72],
        [2974.37, 83.84, -1451.2, 2950.15, 83.84, -1451.24, 2950.16, 86.76, -1456.72],
        [2974.37, 83.84, -1451.2, 2950.16, 86.76, -1456.72, 2974.38, 86.76, -1456.68]
      ]
    }],
    outline: [[2950.75, -1451.84], [2973.77, -1451.8], [2973.78, -1461.57], [2950.77, -1461.6]],
    doors: [
      { on: [[2973.78, -1461.57], [2950.77, -1461.6]], s: 11.51, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[2950.75, -1451.84], [2973.77, -1451.8]], s: 11.51, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A large barn of 1960 in the meadows of the Flüela valley east of Davos Dorf (22 × 10 m, batch 1 of 11/1766/1022);
    // the survey has it as a block 10 m high, the roof built as a low saddle along its length with its ridge at the
    // block's top. No photograph shows it (Mapillary has no views off the Flüelapassstrasse's farm tracks; the web search
    // for the address found the Flüela pass's hospice and new chalets elsewhere): dark boards over a rendered stable
    // floor, a row of small windows and its hay doors are guessed, as the valley's barns.
    id: 'w611657323', name: 'the barn at Flüelapassstrasse 2.6',
    exclude: [{ x: 3057.1, z: -1436.2, r: 3 }],
    floor: 80.02, storey: 3.3, base: 78.97, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 83.32, colour: C.barn },
    winUpTo: 83.32,
    parts: [
      { ring: [[3044.7, -1435.4], [3066.01, -1427.66], [3069.4, -1436.98], [3048.09, -1444.72]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3047.73, 87.26, -1445.49, 3070.17, 87.26, -1437.34, 3068.27, 90.17, -1432.12],
        [3047.73, 87.26, -1445.49, 3068.27, 90.17, -1432.12, 3045.83, 90.17, -1440.26],
        [3066.37, 87.26, -1426.89, 3043.93, 87.26, -1435.04, 3045.83, 90.17, -1440.26],
        [3066.37, 87.26, -1426.89, 3045.83, 90.17, -1440.26, 3068.27, 90.17, -1432.12]
      ]
    }],
    outline: [[3044.7, -1435.4], [3066.01, -1427.66], [3069.4, -1436.98], [3048.09, -1444.72]],
    doors: [
      { on: [[3069.4, -1436.98], [3048.09, -1444.72]], s: 11.34, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[3044.7, -1435.4], [3066.01, -1427.66]], s: 11.34, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A flat-roofed building OpenStreetMap lacks (top 32.8; batch 6 of 11/1759/1025) on the slope west of Baslerstrasse 4,
    // dug into it on its uphill side: no other module excluded it, so it stood as a blank box. No photograph shows it:
    // white render, two garage doors to the downhill side and a terrace railing are guessed.
    id: null, name: 'the garage below Baslerstrasse 4 (OpenStreetMap lacks it)',
    exclude: [{ x: 1755.6, z: -1810.8, r: 3 }],
    floor: 27.06, storey: 2.7, base: 26.01, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 29.76,
    parts: [
      { ring: [[1752.23, -1815.9], [1761.56, -1812.18], [1758.97, -1805.62], [1749.62, -1809.31]], top: 32.76, railing: [0.13, 0.068, 0.036] }
    ],
    roofs: [],
    outline: [[1752.23, -1815.9], [1761.56, -1812.18], [1758.97, -1805.62], [1749.62, -1809.31]],
    cornice: { out: 0.2, thick: 0.25, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[1749.62, -1809.31], [1758.97, -1805.62]], s: 2.51, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[1749.62, -1809.31], [1758.97, -1805.62]], s: 7.54, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  }
];
lowerHouses('oberhoefji', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn; none here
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
 * OpenStreetMap does not have (js/oberhoefji.js gives it colliders of its own)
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
export const VIEWS = { oberhoefji: [1740, 35, -1610, 1790, 26, -1665], flueelastrasse: [1846, 21.5, -1768, 1880, 21, -1750], hoehwald: [2060, 30, -3420, 2100, 18, -3385], surlej: [2084, 25, -3466, 2106, 27, -3492], flueelapass: [2690, 74, -1420, 2714, 76, -1455], seeweg: [1712, 24, -3462, 1745, 20, -3470] };

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
