// The houses of Davos Dorf's north-east between the railway and the Flüelastrasse (js/seewiesenstrasse.js): the Nino Unold
// garage at the level crossing, the Parsennstrasse's and the Museumstrasse's blocks, the Seehornstrasse's, the row of five on
// the Pischastrasse, the block In den Seewiesen and the holiday houses of the Seewiesenstrasse, the Flüelastrasse's houses
// up to number 19, and the old houses and the stable on the Stillistrasse: 37 houses OpenStreetMap has and two
// buildings it lacks, by hand in one module, each its surveyed volumes, its roofs and its look. Pure data and frame maths,
// shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Where one batch holds two houses
// OpenStreetMap draws apart (the Nino Unold garage's three footprints, Seehornstrasse 4 and 4b, Seewiesenstrasse 9 and 11
// and the others named at each house), the house takes both: the neighbour's footprint gets no walls of its own; the row
// of five on the Pischastrasse, one batch under one roof, is cut at the joints OpenStreetMap draws, each house its piece
// and the roof's triangles over it. Names, years and storeys from the Swiss building register.
// Photographs: Mapillary's street views (CC BY-SA, 2014–2026) along the Flüelastrasse, the Bahnhofstrasse and the
// Stillistrasse, and a web search for each named house or block (one per house). Matched are the Nino Unold garage, the
// block In den Seewiesen, the Chesa Nova and the house Zur Stilli (sure), the Parsennblick, the flats at Parsennstrasse 4,
// the long white house by the Parsennstrasse, the new houses at Museumstrasse 22, the houses at Flüelastrasse 19 and the
// dark house and the stable on the Stillistrasse (fairly sure), the Carlina Chesa, the Seewiesen group and the flats at
// Stillistrasse 8 (not sure). The other looks are guessed after the quarter's style; each house's note says which.
// The quarter: blocks of flats of the 1960s–70s on the valley floor north of the Davosersee in white, cream or pale render
// with stacks of dark timber balconies, the new flats of 2013–2026 with dark frames and glass, the holiday houses of the
// Seewiesen under broad dark roofs, the white chalets at Flüelastrasse 19, and on the Stillistrasse, above Dorf, dark log
// houses and a stable.
import { lowerHouses } from './house-heights.js';
import { UNOLD } from './unold-data.js';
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
  concrete: [0.3, 0.29, 0.27],
  paleYellow: [0.6, 0.52, 0.27], blush: [0.6, 0.5, 0.45], paleCream: [0.6, 0.55, 0.42], salmon: [0.6, 0.45, 0.37], greige: [0.47, 0.45, 0.4],
  orange: [0.58, 0.3, 0.15], sage: [0.44, 0.47, 0.42]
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
    // The garage of Nino Unold with flats over it (Flüelastrasse 2 and 2b): js/unold.js draws it, after street views and
    // pictures from a drone; here only that the survey's batch (7 of 11/1755/1025) for the three footprints OpenStreetMap
    // draws gives way to it, and the ground its walls stand on, which stops the player.
    id: 'w1527421800', name: 'the Nino Unold garage and its flats at Flüelastrasse 2 and 2b', hand: 'elsewhere',
    exclude: [{ x: 1054.6, z: -1736.4, r: 3 }],
    floor: 1.4, storey: 2.85, base: 0.6, colour: C.salmon, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w127047334', 'w127047393'],
    parts: [{ ring: UNOLD.outline, top: 17.5 }], roofs: [], steps: [], outline: UNOLD.outline, balconies: [], doors: []
  },
  {
    // The house Chesa Nova (Museumstrasse 15, four storeys in the register) under a flat roof of 14.5 (batch 6 of
    // 11/1755/1023) and the low annex east of it that OpenStreetMap draws apart (w1527421792; batch 3, 3.9). A web search
    // for the name found holiday-flat photographs of it (sure: its name painted on the wall): a pale cream block of four
    // storeys over a ground floor of garages, plain windows, dark broad eaves, the long side's balconies with dark boards.
    id: 'w1527437018', name: 'the Chesa Nova at Museumstrasse 15',
    exclude: [{ x: 1055.4, z: -1539.9, r: 3 }, { x: 1069.5, z: -1528.2, r: 3 }],
    floor: -2.58, storey: 2.8, base: -3.63, colour: C.paleCream, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w1527421792'],
    parts: [
      { ring: [[1060.6, -1547.34], [1060.35, -1546.23], [1053.31, -1547.62], [1053.54, -1548.74], [1047.04, -1550.02], [1043.78, -1533.54], [1063.66, -1529.61], [1066.92, -1546.09]], top: 14.53 },
      { ring: [[1062.97, -1530.51], [1062.03, -1525.79], [1075.88, -1523.05], [1077.06, -1529.05], [1076.58, -1529.15], [1076.89, -1530.67], [1063.63, -1533.29], [1063.07, -1530.49]], top: 3.91 }
    ],
    roofs: [],
    outline: [[1060.6, -1547.34], [1060.35, -1546.23], [1053.31, -1547.62], [1053.54, -1548.74], [1047.04, -1550.02], [1043.78, -1533.54], [1062.82, -1529.78], [1062.03, -1525.79], [1075.88, -1523.05], [1077.06, -1529.05], [1076.58, -1529.15], [1076.89, -1530.67], [1064.36, -1533.15], [1066.92, -1546.09]],
    cornice: { out: 0.6, thick: 0.35, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[1043.78, -1533.54], [1063.66, -1529.61]], s0: 0.5, s1: 19.25, floors: [0.22, 3.02], depth: 1.4, rail: 'timberWhite' },
      { on: [[1043.78, -1533.54], [1063.66, -1529.61]], s0: 0.5, s1: 19.75, floors: [5.82, 8.62, 11.42], depth: 1.4, rail: 'timberWhite' },
      { on: [[1062.03, -1525.79], [1075.88, -1523.05]], s0: 0.5, s1: 13.5, floors: [0.22], depth: 1.4, rail: 'timberWhite' },
      { on: [[1047.04, -1550.02], [1043.78, -1533.54]], s0: 0.5, s1: 16.25, floors: [0.22, 3.02, 5.82, 8.62, 11.42], depth: 1.4, rail: 'timberWhite' },
      { on: [[1062.97, -1530.51], [1062.03, -1525.79]], s0: 0.75, s1: 4.25, floors: [0.22], depth: 1.4, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[1053.54, -1548.74], [1047.04, -1550.02]], s: 3.31, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[1053.54, -1548.74], [1047.04, -1550.02]], s: 1.99, w: 2.8, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // The house Parsennblick (Parsennstrasse 6, five storeys) under flat roofs of 15.8 and 18.1 (batch 2 of 11/1755/1025),
    // east of the Nino Unold garage. A web search for the name found holiday-flat photographs (fairly sure: five storeys
    // and the name): pale cream render, stacks of dark timber balconies at its corners, a stone foot, dark eaves.
    id: 'w219405903', name: 'the Parsennblick at Parsennstrasse 6',
    exclude: [{ x: 1079.4, z: -1724, r: 3 }],
    floor: -2.06, storey: 2.93, base: -3.11, colour: C.paleCream, shutters: SHUTTERS.none, bay: 1, plinth: 1,
    parts: [
      { ring: [[1064.69, -1723.49], [1064.76, -1721.84], [1063.2, -1721.77], [1063.5, -1714.39], [1071.65, -1714.73], [1071.63, -1715.41], [1074.77, -1715.55], [1074.81, -1714.6], [1081.57, -1714.89], [1081.54, -1715.61], [1089.11, -1715.92], [1089.14, -1715.2], [1095.89, -1715.48], [1095.71, -1720.45], [1094.51, -1720.51], [1094.18, -1722.27], [1088.09, -1728.86], [1088.6, -1729.51], [1085.6, -1732.53], [1073.99, -1731.99], [1073.9, -1733.01], [1071.34, -1732.9], [1068.39, -1729.65], [1069.11, -1729.01]], top: 15.81 },
      { ring: [[1075.03, -1728.32], [1075.08, -1727.1], [1073.69, -1727.04], [1073.96, -1720.71], [1082.64, -1721.07], [1082.33, -1728.62]], top: 18.09 }
    ],
    roofs: [],
    outline: [[1064.69, -1723.49], [1064.76, -1721.84], [1063.2, -1721.77], [1063.5, -1714.39], [1071.65, -1714.73], [1071.63, -1715.41], [1074.77, -1715.55], [1074.81, -1714.6], [1081.57, -1714.89], [1081.54, -1715.61], [1089.11, -1715.92], [1089.14, -1715.2], [1095.89, -1715.48], [1095.71, -1720.45], [1094.51, -1720.51], [1094.18, -1722.27], [1088.09, -1728.86], [1088.6, -1729.51], [1085.6, -1732.53], [1073.99, -1731.99], [1073.9, -1733.01], [1071.34, -1732.9], [1068.39, -1729.65], [1069.11, -1729.01]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[1063.5, -1714.39], [1071.65, -1714.73]], s0: 0.5, s1: 7.5, floors: [3.8, 6.73, 9.66, 12.59], depth: 1.5, rail: 'timber' },
      { on: [[1074.81, -1714.6], [1081.57, -1714.89]], s0: 0.5, s1: 6.25, floors: [3.8, 6.73, 9.66, 12.59], depth: 1.5, rail: 'timber' },
      { on: [[1081.54, -1715.61], [1089.11, -1715.92]], s0: 0.5, s1: 7, floors: [3.8, 6.73, 9.66, 12.59], depth: 1.5, rail: 'timber' },
      { on: [[1089.14, -1715.2], [1095.89, -1715.48]], s0: 0.5, s1: 6.25, floors: [0.87, 3.8, 6.73, 9.66, 12.59], depth: 1.5, rail: 'timber' },
      { on: [[1063.2, -1721.77], [1063.5, -1714.39]], s0: 0.5, s1: 6.75, floors: [3.8, 6.73, 9.66, 12.59], depth: 1.5, rail: 'timber' },
      { on: [[1069.11, -1729.01], [1064.69, -1723.49]], s0: 0.5, s1: 6.5, floors: [3.8, 6.73, 9.66, 12.59], depth: 1.5, rail: 'timber' }
    ],
    doors: [
      { on: [[1071.63, -1715.41], [1074.77, -1715.55]], s: 1.57, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A low building of 1967 (Museumstrasse 17.1) of two flat roofs at 3.5 and 5.3 (batch 5 of 11/1755/1023), garages and
    // rooms behind the Museumstrasse's blocks. Mapillary's views of 2014 from the south pass it under snow: a light grey
    // render, one row of windows and a garage door are guessed.
    id: 'w127034358', name: 'the low house at Museumstrasse 17',
    exclude: [{ x: 1088.1, z: -1555.7, r: 3 }],
    floor: -1.99, storey: 3.3, base: -3.04, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.2, plinth: 0.35,
    winUpTo: 1.31,
    parts: [
      { ring: [[1071.95, -1551.73], [1078.2, -1550.49], [1079.58, -1557.47], [1080.05, -1557.38], [1081.45, -1564.49], [1074.74, -1565.82]], top: 3.45 },
      { ring: [[1079.58, -1557.47], [1078.2, -1550.49], [1103.01, -1545.58], [1104.4, -1552.56]], top: 5.32 }
    ],
    roofs: [],
    outline: [[1103.01, -1545.58], [1104.4, -1552.56], [1080.05, -1557.38], [1081.45, -1564.49], [1074.74, -1565.82], [1071.95, -1551.73]],
    doors: [
      { on: [[1078.2, -1550.49], [1103.01, -1545.58]], s: 12.65, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[1078.2, -1550.49], [1103.01, -1545.58]], s: 12.65, w: 3, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A house of flats of 1967 (Parsennstrasse 4, four storeys) under a flat roof of 15.6 (batch 1 of 11/1755/1025).
    // Mapillary's views of 2026 from the Flüelastrasse's crossing in the north-west show its north-west front: a pale
    // block of regular windows under a flat roof (fairly sure). A web search for the address found an agent's photograph
    // of a light grey block of this kind with glass balconies under dark eaves (not sure it is this one): light grey
    // render, glass balconies to the south and east.
    id: 'w116881267', name: 'the flats at Parsennstrasse 4',
    exclude: [{ x: 1114.2, z: -1750.1, r: 3 }],
    floor: -0.26, storey: 3.11, base: -1.31, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1114.8, -1736.47], [1115.49, -1736.99], [1117.71, -1734.08], [1124.85, -1739.53], [1125.32, -1738.91], [1129.67, -1742.22], [1118.16, -1757.32], [1118.68, -1757.72], [1112.36, -1766.01], [1098.77, -1755.64], [1111.84, -1738.51], [1112.73, -1739.18]], top: 15.58 }
    ],
    roofs: [],
    outline: [[1114.8, -1736.47], [1115.49, -1736.99], [1117.71, -1734.08], [1124.85, -1739.53], [1125.32, -1738.91], [1129.67, -1742.22], [1118.16, -1757.32], [1118.68, -1757.72], [1112.36, -1766.01], [1098.77, -1755.64], [1111.84, -1738.51], [1112.73, -1739.18]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[1117.71, -1734.08], [1124.85, -1739.53]], s0: 0.5, s1: 8.25, floors: [2.85, 5.96, 9.07, 12.18], depth: 1.5, rail: 'glass' },
      { on: [[1125.32, -1738.91], [1129.67, -1742.22]], s0: 0.5, s1: 4.75, floors: [2.85, 5.96, 9.07, 12.18], depth: 1.5, rail: 'glass' },
      { on: [[1129.67, -1742.22], [1118.16, -1757.32]], s0: 0.5, s1: 18.25, floors: [2.85, 5.96, 9.07, 12.18], depth: 1.5, rail: 'glass' },
      { on: [[1118.68, -1757.72], [1112.36, -1766.01]], s0: 0.5, s1: 9.75, floors: [2.85, 5.96, 9.07, 12.18], depth: 1.5, rail: 'glass' }
    ],
    doors: [
      { on: [[1117.71, -1734.08], [1124.85, -1739.53]], s: 4.49, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A flat-roofed building of three storeys (15.96) and its lower wing (12.1) (batches 8 and 0 of 11/1755/1025; the
    // register has no address for its outline). Mapillary's views of 2016 from the west along the Flüelastrasse show a
    // long white house of three storeys with rows of dark-framed windows under a flat roof (fairly sure).
    id: 'w127047338', name: 'the long white house by the Parsennstrasse',
    exclude: [{ x: 1137.2, z: -1772, r: 3 }, { x: 1138.5, z: -1772.7, r: 3 }],
    floor: -0.3, storey: 3.03, base: -1.35, colour: C.white, shutters: SHUTTERS.dark, bay: 0.85, plinth: 0.35,
    parts: [
      { ring: [[1145.67, -1772.42], [1144.73, -1771.9], [1142.51, -1775.96], [1143.42, -1776.46], [1139.58, -1783.36], [1126.26, -1775.93], [1134.8, -1760.6], [1148.13, -1768.02]], top: 15.96 },
      { ring: [[1122.78, -1773.99], [1131.13, -1758.75], [1154.26, -1771.43], [1145.9, -1786.67]], top: 12.11 }
    ],
    roofs: [],
    outline: [[1122.78, -1773.99], [1131.13, -1758.75], [1134.73, -1760.72], [1134.8, -1760.6], [1148.13, -1768.02], [1148.11, -1768.06], [1154.26, -1771.43], [1145.9, -1786.67], [1139.65, -1783.24], [1139.58, -1783.36], [1126.26, -1775.93], [1126.27, -1775.91]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[1145.9, -1786.67], [1122.78, -1773.99]], s: 13.18, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Carlina Chesa (Parsennstrasse 1, four storeys) under a flat roof of 15.6 (batch 4 of 11/1755/1025) and the
    // low annex east of it (batch 10). A web search for the name found holiday-flat photographs of a white block with long
    // balconies of dark boards under dark eaves (not sure it is this one): white render, balcony bands to the south and
    // west.
    id: 'w127047327', name: 'the Carlina Chesa at Parsennstrasse 1',
    exclude: [{ x: 1154.8, z: -1723.1, r: 3 }],
    floor: -0.45, storey: 3.15, base: -1.5, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1152.37, -1737.54], [1141.41, -1731.97], [1144.47, -1725.97], [1145.46, -1726.47], [1153.08, -1711.48], [1153.82, -1711.86], [1155.56, -1708.44], [1168.18, -1714.87], [1156.52, -1737.78], [1153.13, -1736.05]], top: 15.61 }
    ],
    roofs: [],
    outline: [[1152.37, -1737.54], [1141.41, -1731.97], [1144.47, -1725.97], [1145.46, -1726.47], [1153.08, -1711.48], [1153.82, -1711.86], [1155.56, -1708.44], [1168.18, -1714.87], [1156.52, -1737.78], [1153.13, -1736.05]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[1155.56, -1708.44], [1168.18, -1714.87]], s0: 0.5, s1: 13.5, floors: [2.7, 5.85, 9, 12.15], depth: 1.6, rail: 'timberWhite' },
      { on: [[1141.41, -1731.97], [1144.47, -1725.97]], s0: 0.5, s1: 6, floors: [2.7, 5.85, 9, 12.15], depth: 1.6, rail: 'timberWhite' },
      { on: [[1145.46, -1726.47], [1153.08, -1711.48]], s0: 0.5, s1: 16.25, floors: [2.7, 5.85, 9, 12.15], depth: 1.6, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[1156.52, -1737.78], [1153.13, -1736.05]], s: 1.9, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The block In den Seewiesen of 1971 (Bahnhofstrasse 10, six storeys) under its stepped flat roofs from 17.0 to 23.6
    // (batch 3 of 11/1755/1026). Mapillary's views of 2017–2018 from the south-west along the Bahnhofstrasse show it on
    // the right: white render and stacks of dark timber balconies (fairly sure).
    id: 'w117138664', name: 'the block In den Seewiesen at Bahnhofstrasse 10',
    exclude: [{ x: 1179, z: -1908.8, r: 3 }],
    floor: 0.12, storey: 3.1, base: -0.93, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1189.01, -1914.89], [1189.31, -1911.62], [1188.4, -1911.54], [1189.08, -1904.19], [1190.11, -1904.28], [1190.15, -1903.83], [1198.84, -1904.63], [1199.2, -1900.67], [1200.22, -1900.76], [1199.94, -1903.77], [1202.01, -1903.96], [1201.28, -1911.89], [1198.84, -1912.44], [1198.54, -1915.77]], top: 17 },
      { ring: [[1198.66, -1895.6], [1198.25, -1900], [1191.73, -1899.4], [1192.13, -1895.01]], top: 17 },
      { ring: [[1167.98, -1917.35], [1170.63, -1917.6], [1170.96, -1913.98], [1172.46, -1914.12], [1172.35, -1915.24], [1174.78, -1915.46], [1174.17, -1922.14], [1175.21, -1922.24], [1174.4, -1931.06], [1164.31, -1930.13], [1164.62, -1926.73], [1161.8, -1926.47], [1162.27, -1921.37], [1160.24, -1921.18], [1160.64, -1916.85], [1163.82, -1917.15], [1163.39, -1921.77], [1167.54, -1922.15]], top: 18.13 },
      { ring: [[1198.84, -1904.63], [1190.15, -1903.83], [1190.43, -1900.75], [1191.6, -1900.86], [1191.73, -1899.4], [1199.25, -1900.09]], top: 19.28 },
      { ring: [[1184.24, -1900.45], [1188.12, -1900.8], [1188.69, -1894.69], [1192.13, -1895.01], [1191.6, -1900.86], [1190.43, -1900.75], [1190.11, -1904.28], [1183.94, -1903.71]], top: 19.89 },
      { ring: [[1168.98, -1908.93], [1169.2, -1906.62], [1173.38, -1907], [1172.72, -1914.14], [1170.96, -1913.98], [1170.63, -1917.6], [1167.98, -1917.35], [1167.54, -1922.15], [1163.39, -1921.77], [1163.82, -1917.15], [1158.15, -1916.63], [1158.85, -1908.95], [1160.07, -1909.06], [1159.81, -1911.92], [1160.9, -1912.02], [1160.51, -1916.22], [1164.96, -1916.63], [1165.35, -1912.43], [1169.77, -1912.84], [1170.12, -1909.03]], top: 20.75 },
      { ring: [[1180.04, -1904.41], [1180.43, -1900.16], [1165.82, -1898.81], [1166.55, -1890.9], [1170.51, -1891.26], [1170.68, -1889.44], [1170.1, -1889.38], [1170.41, -1885.99], [1175.52, -1886.46], [1175.12, -1890.79], [1180.38, -1891.27], [1180.72, -1887.63], [1185, -1888.03], [1184.58, -1892.66], [1188.84, -1893.05], [1188.12, -1900.8], [1184.24, -1900.45], [1183.84, -1904.76]], top: 22.1 },
      { ring: [[1160.51, -1916.22], [1160.9, -1912.02], [1159.81, -1911.92], [1160.07, -1909.06], [1157.72, -1908.84], [1157.77, -1908.29], [1156.05, -1908.13], [1156.51, -1903.17], [1157.77, -1908.29], [1158.82, -1903.38], [1169.2, -1906.62], [1168.98, -1908.93], [1170.12, -1909.03], [1169.77, -1912.84], [1165.35, -1912.43], [1164.96, -1916.63]], top: 23.51 },
      { ring: [[1179.8, -1907.02], [1177.08, -1906.77], [1169.2, -1906.62], [1158.82, -1903.38], [1159.29, -1898.21], [1180.43, -1900.16]], top: 23.61 },
      { ring: [[1157.77, -1908.29], [1156.51, -1903.17], [1158.82, -1903.38]], top: 23.61 }
    ],
    roofs: [],
    outline: [[1165.82, -1898.81], [1166.55, -1890.9], [1170.51, -1891.26], [1170.68, -1889.44], [1170.1, -1889.38], [1170.41, -1885.99], [1175.52, -1886.46], [1175.12, -1890.79], [1180.38, -1891.27], [1180.72, -1887.63], [1185, -1888.03], [1184.58, -1892.66], [1188.84, -1893.05], [1188.69, -1894.69], [1198.66, -1895.6], [1198.25, -1900], [1199.25, -1900.09], [1199.2, -1900.67], [1200.22, -1900.76], [1199.94, -1903.77], [1202.01, -1903.96], [1201.28, -1911.89], [1198.84, -1912.44], [1198.54, -1915.77], [1189.01, -1914.89], [1189.31, -1911.62], [1188.4, -1911.54], [1189.08, -1904.19], [1183.94, -1903.71], [1183.84, -1904.76], [1180.04, -1904.41], [1179.8, -1907.02], [1177.08, -1906.77], [1169.2, -1906.62], [1173.38, -1907], [1172.72, -1914.14], [1172.46, -1914.12], [1172.35, -1915.24], [1174.78, -1915.46], [1174.17, -1922.14], [1175.21, -1922.24], [1174.4, -1931.06], [1164.31, -1930.13], [1164.62, -1926.73], [1161.8, -1926.47], [1162.27, -1921.37], [1160.24, -1921.18], [1160.64, -1916.86], [1158.15, -1916.63], [1158.85, -1908.95], [1157.72, -1908.84], [1157.77, -1908.29], [1156.05, -1908.13], [1156.51, -1903.17], [1158.82, -1903.38], [1159.29, -1898.21]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[1192.13, -1895.01], [1198.66, -1895.6]], s0: 0.5, s1: 6, floors: [3.22, 6.32, 9.42, 12.52, 3.22, 6.32, 9.42, 12.52], depth: 1.6, rail: 'timber' },
      { on: [[1170.41, -1885.99], [1175.52, -1886.46]], s0: 0.5, s1: 4.5, floors: [3.22, 6.32, 9.42, 12.52, 15.62, 18.72, 3.22, 6.32, 9.42, 12.52, 15.62, 18.72], depth: 1.6, rail: 'timber' },
      { on: [[1175.12, -1890.79], [1180.38, -1891.27]], s0: 0.5, s1: 4.75, floors: [3.22, 6.32, 9.42, 12.52, 15.62, 18.72, 3.22, 6.32, 9.42, 12.52, 15.62, 18.72], depth: 1.6, rail: 'timber' },
      { on: [[1180.72, -1887.63], [1185, -1888.03]], s0: 0.5, s1: 3.75, floors: [3.22, 6.32, 9.42, 12.52, 15.62, 18.72, 3.22, 6.32, 9.42, 12.52, 15.62, 18.72], depth: 1.6, rail: 'timber' },
      { on: [[1184.58, -1892.66], [1188.84, -1893.05]], s0: 0.5, s1: 3.75, floors: [3.22, 6.32, 9.42, 12.52, 15.62, 18.72, 3.22, 6.32, 9.42, 12.52, 15.62, 18.72], depth: 1.6, rail: 'timber' },
      { on: [[1188.4, -1911.54], [1189.08, -1904.19]], s0: 0.5, s1: 6.75, floors: [6.32, 9.42, 12.52, 6.32, 9.42, 12.52], depth: 1.6, rail: 'timber' },
      { on: [[1161.8, -1926.47], [1162.27, -1921.37]], s0: 0.5, s1: 4.5, floors: [6.32, 9.42, 12.52, 15.62, 6.32, 9.42, 12.52, 15.62], depth: 1.6, rail: 'timber' },
      { on: [[1160.24, -1921.18], [1160.64, -1916.85]], s0: 0.5, s1: 3.75, floors: [6.32, 9.42, 12.52, 15.62, 6.32, 9.42, 12.52, 15.62], depth: 1.6, rail: 'timber' },
      { on: [[1158.15, -1916.63], [1158.85, -1908.95]], s0: 0.5, s1: 7, floors: [6.32, 9.42, 12.52, 15.62, 6.32, 9.42, 12.52, 15.62], depth: 1.6, rail: 'timber' },
      { on: [[1165.82, -1898.81], [1166.55, -1890.9]], s0: 0.5, s1: 7.25, floors: [6.32, 9.42, 12.52, 15.62, 18.72, 6.32, 9.42, 12.52, 15.62, 18.72], depth: 1.6, rail: 'timber' },
      { on: [[1156.05, -1908.13], [1156.51, -1903.17]], s0: 0.5, s1: 4.25, floors: [6.32, 9.42, 12.52, 15.62, 18.72, 6.32, 9.42, 12.52, 15.62, 18.72], depth: 1.6, rail: 'timber' },
      { on: [[1158.82, -1903.38], [1159.29, -1898.21]], s0: 0.5, s1: 4.5, floors: [6.32, 9.42, 12.52, 15.62, 18.72, 6.32, 9.42, 12.52, 15.62, 18.72], depth: 1.6, rail: 'timber' }
    ],
    doors: [
      { on: [[1183.84, -1904.76], [1180.04, -1904.41]], s: 1.91, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Houses of flats of 1962 (Seehornstrasse 4 and 4b, four storeys in the register) under one flat roof of 18.7 (batch 9
    // of 11/1755/1025) for the three footprints OpenStreetMap draws (w127047415, w1527421798, w1527421799). No photograph
    // that fits: cream render, brown shutters and timber balconies to the south and west are guessed.
    id: 'w127047415', name: 'the flats at Seehornstrasse 4 and 4b',
    exclude: [{ x: 1191.4, z: -1732.7, r: 3 }],
    floor: 2.19, storey: 2.7, base: 1.14, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1527421798', 'w1527421799'],
    parts: [
      { ring: [[1189.45, -1754.04], [1176.74, -1749.1], [1186.45, -1724.13], [1188.45, -1724.91], [1193.72, -1711.35], [1206.05, -1716.14], [1200.5, -1730.43], [1199.09, -1729.88], [1197.55, -1733.85], [1198.23, -1734.11], [1197.07, -1737.1], [1196.21, -1736.77], [1193.4, -1744], [1194.28, -1744.34], [1193.04, -1747.54], [1192.11, -1747.18]], top: 18.69 }
    ],
    roofs: [],
    outline: [[1189.45, -1754.04], [1176.74, -1749.1], [1186.45, -1724.13], [1188.45, -1724.91], [1193.72, -1711.35], [1206.05, -1716.14], [1200.5, -1730.43], [1199.09, -1729.88], [1197.55, -1733.85], [1198.23, -1734.11], [1197.07, -1737.1], [1196.21, -1736.77], [1193.4, -1744], [1194.28, -1744.34], [1193.04, -1747.54], [1192.11, -1747.18]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[1193.72, -1711.35], [1206.05, -1716.14]], s0: 0.5, s1: 12.5, floors: [4.89, 7.59, 10.29, 12.99, 15.69], depth: 1.4, rail: 'timber' },
      { on: [[1176.74, -1749.1], [1186.45, -1724.13]], s0: 0.5, s1: 26.25, floors: [4.89, 7.59, 10.29, 12.99, 15.69], depth: 1.4, rail: 'timber' },
      { on: [[1188.45, -1724.91], [1193.72, -1711.35]], s0: 0.5, s1: 14, floors: [4.89, 7.59, 10.29, 12.99, 15.69], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1196.21, -1736.77], [1193.4, -1744]], s: 3.88, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A low flat-roofed building of 1962 (Flüelastrasse 5.1, 8.7; batch 10 of 11/1756/1026) beside the houses of the
    // Flüelastrasse. Mapillary's view of 2019 from the north-west shows a grey concrete wall under snow-laden firs (fairly
    // sure): grey concrete, one row of windows and a garage door.
    id: 'w1527419586', name: 'the low building at Flüelastrasse 5',
    exclude: [{ x: 1207.6, z: -1863.4, r: 3 }],
    floor: 2.62, storey: 2.88, base: 1.57, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.3, plinth: 0.35,
    winUpTo: 5.5,
    parts: [
      { ring: [[1208.24, -1854.76], [1217.46, -1863.09], [1214.09, -1866.82], [1210.94, -1863.98], [1203.76, -1871.94], [1197.69, -1866.46]], top: 8.67 }
    ],
    roofs: [],
    outline: [[1208.24, -1854.76], [1217.46, -1863.09], [1214.09, -1866.82], [1210.94, -1863.98], [1203.76, -1871.94], [1197.69, -1866.46]],
    doors: [
      { on: [[1197.69, -1866.46], [1208.24, -1854.76]], s: 7.88, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[1197.69, -1866.46], [1208.24, -1854.76]], s: 7.88, w: 3, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // Haus B of the new flats on the Museumstrasse (22d, 2026) where the survey has a flat-roofed volume of 10.3 (batch 2
    // of 11/1756/1024). A web search found the builder's photographs of the new houses at Museumstrasse 22 (fairly sure:
    // the street and the years): pale grey-green render, dark frames, glass loggias. The survey's volume is older and
    // lower.
    id: 'w1237213286', name: 'Haus B at Museumstrasse 22d',
    exclude: [{ x: 1231.6, z: -1616.6, r: 3 }],
    floor: 2.64, storey: 2.65, base: 1.59, colour: C.sage, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[1235.97, -1629.08], [1230.34, -1626.62], [1217.06, -1624.71], [1218.54, -1614.29], [1217.41, -1609.83], [1227.59, -1607.7], [1235.65, -1604.24], [1245.79, -1620.02]], top: 10.27 }
    ],
    roofs: [],
    outline: [[1235.97, -1629.08], [1230.34, -1626.62], [1217.06, -1624.71], [1218.54, -1614.29], [1217.41, -1609.83], [1227.59, -1607.7], [1235.65, -1604.24], [1245.79, -1620.02]],
    cornice: { out: 0.2, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[1217.41, -1609.83], [1227.59, -1607.7]], s0: 0.5, s1: 9.75, floors: [5.29], depth: 1.6, rail: 'glass' },
      { on: [[1227.59, -1607.7], [1235.65, -1604.24]], s0: 0.5, s1: 8.25, floors: [5.29], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[1217.41, -1609.83], [1227.59, -1607.7]], s: 5.2, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The house at Pischastrasse 2, the west end of a row of five houses under one low roof (18.3–20.4; batch 0 of
    // 11/1756/1025, cut at the joints OpenStreetMap draws). No photograph that fits: cream render, brown shutters, timber
    // balconies to the south and a brown roof are guessed.
    id: 'w1527419580', name: 'the house at Pischastrasse 2',
    exclude: [{ x: 1270.4, z: -1756.5, r: 3 }],
    floor: 1.88, storey: 2.68, base: 0.83, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1216.38, -1762.9], [1228.33, -1771.13], [1232.97, -1764.38], [1247.54, -1774.38], [1251.66, -1751.76], [1244.89, -1761.58], [1232.31, -1752.92], [1229.75, -1756.65], [1231.07, -1757.55], [1228.96, -1760.61], [1220.32, -1754.67], [1217.62, -1758.59], [1218.79, -1759.39]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1244.75, 19.27, -1761.78, 1251.66, 19.26, -1751.76, 1245.27, 19.27, -1762.13],
        [1251.66, 19.26, -1751.76, 1255.69, 19.26, -1759.99, 1245.27, 19.27, -1762.13],
        [1255.69, 19.26, -1759.99, 1254.38, 19.27, -1766.25, 1245.27, 19.27, -1762.13],
        [1254.38, 19.27, -1766.25, 1249.2, 19.28, -1771.96, 1245.27, 19.27, -1762.13],
        [1245.27, 19.27, -1762.13, 1249.2, 19.28, -1771.96, 1240.28, 19.28, -1769.39],
        [1240.28, 19.28, -1769.39, 1249.2, 19.28, -1771.96, 1247.54, 19.28, -1774.38],
        [1245.27, 18.34, -1762.13, 1240.28, 18.34, -1769.39, 1244.75, 18.34, -1761.78],
        [1229.75, 18.34, -1756.64, 1232.31, 18.34, -1752.92, 1231.07, 18.34, -1757.55],
        [1232.31, 18.34, -1752.92, 1244.89, 18.34, -1761.58, 1231.07, 18.34, -1757.55],
        [1244.89, 18.34, -1761.58, 1244.75, 18.34, -1761.78, 1231.07, 18.34, -1757.55],
        [1217.62, 18.34, -1758.59, 1220.32, 18.34, -1754.67, 1218.79, 18.34, -1759.39],
        [1220.32, 18.34, -1754.67, 1228.96, 18.34, -1760.61, 1218.79, 18.34, -1759.39],
        [1218.79, 18.34, -1759.39, 1228.96, 18.34, -1760.61, 1216.38, 18.34, -1762.9],
        [1216.38, 18.34, -1762.9, 1228.96, 18.34, -1760.61, 1228.33, 18.34, -1771.13],
        [1228.33, 18.34, -1771.13, 1228.96, 18.34, -1760.61, 1232.97, 18.34, -1764.38],
        [1228.96, 18.34, -1760.61, 1231.07, 18.34, -1757.55, 1232.97, 18.34, -1764.38],
        [1231.07, 18.34, -1757.55, 1244.75, 18.34, -1761.78, 1232.97, 18.34, -1764.38],
        [1244.75, 18.34, -1761.78, 1240.28, 18.34, -1769.39, 1232.97, 18.34, -1764.38],
        [1232.97, 18.34, -1764.38, 1240.28, 18.34, -1769.39, 1241.68, 18.34, -1770.38],
        [1241.68, 18.34, -1770.38, 1240.28, 18.34, -1769.39, 1241.69, 18.34, -1770.36]
      ]
    }],
    steps: [
      [1240.28, 19.28, -1769.39, 1240.28, 18.34, -1769.39, 1245.27, 19.27, -1762.13],
      [1240.28, 18.34, -1769.39, 1245.27, 18.34, -1762.13, 1245.27, 19.27, -1762.13],
      [1245.27, 19.27, -1762.13, 1245.27, 18.34, -1762.13, 1244.75, 19.27, -1761.78],
      [1245.27, 18.34, -1762.13, 1244.75, 18.34, -1761.78, 1244.75, 19.27, -1761.78],
      [1244.75, 18.34, -1761.78, 1244.89, 18.34, -1761.58, 1244.75, 19.27, -1761.78],
      [1244.75, 19.27, -1761.78, 1244.89, 18.34, -1761.58, 1251.66, 19.26, -1751.76]
    ],
    outline: [[1216.38, -1762.9], [1228.33, -1771.13], [1232.97, -1764.38], [1247.54, -1774.38], [1251.66, -1751.76], [1244.89, -1761.58], [1232.31, -1752.92], [1229.75, -1756.65], [1231.07, -1757.55], [1228.96, -1760.61], [1220.32, -1754.67], [1217.62, -1758.59], [1218.79, -1759.39]],
    balconies: [
      { on: [[1220.32, -1754.67], [1228.96, -1760.61]], s0: 0.5, s1: 9.75, floors: [4.56, 7.24, 9.92, 12.6, 15.28], depth: 1.4, rail: 'timber' },
      { on: [[1232.31, -1752.92], [1244.89, -1761.58]], s0: 0.5, s1: 14.75, floors: [7.24, 9.92, 12.6, 15.28], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1247.54, -1774.38], [1232.97, -1764.38]], s: 8.84, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house of flats at Flüelastrasse 7 (four storeys; flat roof 17.6) and the taller block east of it that
    // OpenStreetMap draws apart (w493621960; flat roof 20.2), both batch 5 of 11/1756/1026. Mapillary's view of 2014 from
    // the south along the Flüelastrasse shows a pale cream block of regular windows and beyond it a grey one with balcony
    // bands (fairly sure).
    id: 'w117138777', name: 'the flats at Flüelastrasse 7 and their neighbour',
    exclude: [{ x: 1238.3, z: -1874.8, r: 3 }],
    floor: 3.56, storey: 2.72, base: 2.51, colour: C.paleCream, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w493621960'],
    parts: [
      { ring: [[1236.76, -1879.85], [1236.71, -1881.42], [1217.87, -1880.84], [1218.23, -1869.31], [1236.91, -1869.89], [1236.6, -1879.85]], top: 17.58 },
      { ring: [[1236.6, -1879.85], [1236.97, -1867.94], [1258.66, -1868.61], [1258.3, -1880.52]], top: 20.16, colour: C.lightGrey }
    ],
    roofs: [],
    outline: [[1236.91, -1869.89], [1236.97, -1867.94], [1258.66, -1868.61], [1258.3, -1880.52], [1236.76, -1879.85], [1236.71, -1881.42], [1217.87, -1880.84], [1218.23, -1869.31]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[1218.23, -1869.31], [1236.91, -1869.89]], s0: 0.5, s1: 18, floors: [6.28, 9, 11.72, 14.44], depth: 1.5, rail: 'metal' },
      { on: [[1236.97, -1867.94], [1258.66, -1868.61]], s0: 0.5, s1: 21, floors: [6.28, 9, 11.72, 14.44, 17.16], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[1258.66, -1868.61], [1258.3, -1880.52]], s: 5.96, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of flats of 2020 (Seehornstrasse 7 and 7.1) under a flat roof of 19.1 (batch 4 of 11/1756/1025). No
    // photograph that fits: white render, larch on the top storey, dark frames and glass balconies are guessed.
    id: 'w127047375', name: 'the house at Seehornstrasse 7',
    exclude: [{ x: 1231.6, z: -1730.8, r: 3 }],
    floor: 2.65, storey: 2.69, base: 1.6, colour: C.white, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    timber: { from: 16.1, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[1243.54, -1723.75], [1244.04, -1736.74], [1219.57, -1737.69], [1219.07, -1724.7]], top: 19.08 }
    ],
    roofs: [],
    outline: [[1243.54, -1723.75], [1244.04, -1736.74], [1219.57, -1737.69], [1219.07, -1724.7]],
    cornice: { out: 0.3, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[1219.07, -1724.7], [1243.54, -1723.75]], s0: 0.5, s1: 23.75, floors: [5.34, 8.03, 10.72, 13.41, 16.1], depth: 1.8, rail: 'glass' },
      { on: [[1219.57, -1737.69], [1219.07, -1724.7]], s0: 0.5, s1: 12.25, floors: [5.34, 8.03, 10.72, 13.41, 16.1], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[1244.04, -1736.74], [1219.57, -1737.69]], s: 12.24, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The holiday house Seewiesen B (Seewiesenstrasse 3, two storeys) under a saddle roof (ridge 15.0, eaves 12.6; batch 3
    // of 11/1756/1027), one of the Seewiesen group. A web search for the street found a holiday flat's photograph of one
    // of the group (which one is not sure): white render under a broad dark roof, a dark timber balcony across the gable.
    id: 'w117138715', name: 'the house Seewiesen B at Seewiesenstrasse 3',
    exclude: [{ x: 1238.6, z: -1972.9, r: 3 }],
    floor: 3.59, storey: 2.99, base: 2.54, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1242.86, -1978.29], [1229.97, -1978.25], [1229.97, -1975.02], [1228.8, -1975.01], [1228.78, -1967.35], [1245.22, -1967.36], [1248.44, -1969.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1247.17, 14.98, -1972.77, 1246.29, 14.98, -1972.77, 1249.47, 13.57, -1969.07],
        [1249.47, 13.57, -1969.07, 1246.29, 14.98, -1972.77, 1245.43, 12.64, -1966.61],
        [1246.29, 14.98, -1972.77, 1228.79, 14.98, -1972.76, 1245.43, 12.64, -1966.61],
        [1245.43, 12.64, -1966.61, 1228.79, 14.98, -1972.76, 1228.03, 12.64, -1966.6],
        [1228.03, 12.64, -1966.6, 1228.79, 14.98, -1972.76, 1228.04, 14.98, -1972.76],
        [1228.04, 14.98, -1972.76, 1228.79, 14.98, -1972.76, 1228.05, 13.96, -1975.76],
        [1228.05, 13.96, -1975.76, 1228.79, 14.98, -1972.76, 1229.22, 13.96, -1975.76],
        [1229.22, 12.85, -1979, 1229.22, 13.96, -1975.76, 1243.27, 12.84, -1979.04],
        [1229.22, 13.96, -1975.76, 1228.79, 14.98, -1972.76, 1243.27, 12.84, -1979.04],
        [1228.79, 14.98, -1972.76, 1246.29, 14.98, -1972.77, 1243.27, 12.84, -1979.04],
        [1246.29, 14.98, -1972.77, 1247.17, 14.98, -1972.77, 1243.27, 12.84, -1979.04]
      ]
    }],
    outline: [[1242.86, -1978.29], [1229.97, -1978.25], [1229.97, -1975.02], [1228.8, -1975.01], [1228.78, -1967.35], [1245.22, -1967.36], [1248.44, -1969.32]],
    balconies: [
      { on: [[1228.78, -1967.35], [1245.22, -1967.36]], s0: 0.5, s1: 15.75, floors: [6.58, 9.57], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1245.22, -1967.36], [1248.44, -1969.32]], s: 1.88, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1240.47, -1973.67, 15.88]]
  },
  {
    // The holiday house Seewiesen F (Seewiesenstrasse 1, two storeys) under a saddle roof (ridge 14.3; batch 9 of
    // 11/1756/1027), one of the Seewiesen group. A web search for the street found a holiday flat's photograph of one of
    // the group (which one is not sure): white render under a broad dark roof, a dark timber balcony across the gable.
    id: 'w117138768', name: 'the house Seewiesen F at Seewiesenstrasse 1',
    exclude: [{ x: 1235.8, z: -1941.4, r: 3 }],
    floor: 3.73, storey: 2.7, base: 2.68, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1247.18, -1945.45], [1237.52, -1946.16], [1237.43, -1944.99], [1233.25, -1945.32], [1231.97, -1946.57], [1225.13, -1947.08], [1224.44, -1937.71], [1236.06, -1936.96], [1236.14, -1938.12], [1243.67, -1937.69], [1243.53, -1935.79], [1246.45, -1935.58]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1247.82, 14.25, -1940.55, 1246.82, 14.25, -1940.62, 1247.37, 11.77, -1934.51],
        [1242.45, 11.77, -1934.87, 1247.37, 11.77, -1934.51, 1242.59, 12.55, -1936.75],
        [1247.37, 11.77, -1934.51, 1246.82, 14.25, -1940.62, 1242.59, 12.55, -1936.75],
        [1242.59, 12.55, -1936.75, 1246.82, 14.25, -1940.62, 1237.07, 12.51, -1937.06],
        [1246.82, 14.25, -1940.62, 1224.78, 14.25, -1942.24, 1237.07, 12.51, -1937.06],
        [1236.98, 12.03, -1935.9, 1237.07, 12.51, -1937.06, 1223.37, 11.98, -1936.78],
        [1237.07, 12.51, -1937.06, 1224.78, 14.25, -1942.24, 1223.37, 11.98, -1936.78],
        [1223.37, 11.98, -1936.78, 1224.78, 14.25, -1942.24, 1223.78, 14.25, -1942.31],
        [1223.78, 14.25, -1942.31, 1224.78, 14.25, -1942.24, 1224.21, 12.16, -1948.15],
        [1224.21, 12.16, -1948.15, 1224.78, 14.25, -1942.24, 1232.41, 12.16, -1947.54],
        [1232.41, 12.16, -1947.54, 1224.78, 14.25, -1942.24, 1233.69, 12.58, -1946.29],
        [1233.69, 12.58, -1946.29, 1224.78, 14.25, -1942.24, 1236.51, 12.58, -1946.07],
        [1224.78, 14.25, -1942.24, 1246.82, 14.25, -1940.62, 1236.51, 12.58, -1946.07],
        [1236.6, 12.16, -1947.23, 1236.51, 12.58, -1946.07, 1248.25, 12.16, -1946.38],
        [1236.51, 12.58, -1946.07, 1246.82, 14.25, -1940.62, 1248.25, 12.16, -1946.38],
        [1246.82, 14.25, -1940.62, 1247.82, 14.25, -1940.55, 1248.25, 12.16, -1946.38]
      ]
    }],
    outline: [[1247.18, -1945.45], [1237.52, -1946.16], [1237.43, -1944.99], [1233.25, -1945.32], [1231.97, -1946.57], [1225.13, -1947.08], [1224.44, -1937.71], [1236.06, -1936.96], [1236.14, -1938.12], [1243.67, -1937.69], [1243.53, -1935.79], [1246.45, -1935.58]],
    balconies: [
      { on: [[1224.44, -1937.71], [1236.06, -1936.96]], s0: 0.5, s1: 11, floors: [6.43, 9.13], depth: 1.4, rail: 'timber' },
      { on: [[1236.14, -1938.12], [1243.67, -1937.69]], s0: 0.5, s1: 7, floors: [6.43, 9.13], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1247.18, -1945.45], [1237.52, -1946.16]], s: 4.84, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1239.47, -1942.06, 15.15]]
  },
  {
    // Haus A of 2013 (Pischastrasse 2a) in the row of five on the Pischastrasse (batch 0 of 11/1756/1025). No photograph
    // that fits: greige render, larch on the top storey, dark frames and glass balconies are guessed.
    id: 'w127047331', name: 'Haus A at Pischastrasse 2a',
    exclude: [],
    floor: 3.38, storey: 3.1, base: 2.33, colour: C.greige, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    timber: { from: 15.78, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[1247.54, -1774.38], [1249.2, -1771.96], [1251.77, -1773.73], [1256.1, -1767.44], [1254.38, -1766.25], [1257.73, -1761.39], [1258.23, -1756.29], [1251.66, -1751.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1255.69, 19.28, -1759.99, 1258.23, 19.26, -1756.29, 1260.68, 19.28, -1752.74],
        [1256.1, 19.27, -1767.44, 1251.77, 19.28, -1773.73, 1254.38, 19.27, -1766.25],
        [1251.77, 19.28, -1773.73, 1249.2, 19.28, -1771.96, 1254.38, 19.27, -1766.25],
        [1257.73, 19.26, -1761.39, 1254.38, 19.27, -1766.25, 1255.69, 19.26, -1759.99],
        [1258.23, 19.26, -1756.29, 1255.69, 19.26, -1759.99, 1251.66, 19.26, -1751.76],
        [1251.66, 19.26, -1751.76, 1255.69, 19.26, -1759.99, 1245.27, 19.27, -1762.13],
        [1255.69, 19.26, -1759.99, 1254.38, 19.27, -1766.25, 1245.27, 19.27, -1762.13],
        [1254.38, 19.27, -1766.25, 1249.2, 19.28, -1771.96, 1245.27, 19.27, -1762.13],
        [1245.27, 19.27, -1762.13, 1249.2, 19.28, -1771.96, 1240.28, 19.28, -1769.39],
        [1240.28, 19.28, -1769.39, 1249.2, 19.28, -1771.96, 1247.54, 19.28, -1774.38],
        [1260.68, 19.28, -1752.74, 1269.6, 19.28, -1758.88, 1255.69, 19.28, -1759.99],
        [1255.69, 19.28, -1759.99, 1269.6, 19.28, -1758.88, 1269.24, 19.28, -1769.32]
      ]
    }],
    steps: [
      [1257.73, 19.26, -1761.39, 1255.69, 19.26, -1759.99, 1255.69, 19.28, -1759.99],
      [1255.69, 19.26, -1759.99, 1258.23, 19.26, -1756.29, 1255.69, 19.28, -1759.99]
    ],
    outline: [[1247.54, -1774.38], [1249.2, -1771.96], [1251.77, -1773.73], [1256.1, -1767.44], [1254.38, -1766.25], [1257.73, -1761.39], [1258.23, -1756.29], [1251.66, -1751.76]],
    balconies: [
      { on: [[1251.66, -1751.76], [1258.23, -1756.29]], s0: 0.5, s1: 7.25, floors: [6.48, 9.58, 12.68, 15.78], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[1251.77, -1773.73], [1249.2, -1771.96]], s: 1.56, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The holiday house Seewiesen C (Seewiesenstrasse 5, two storeys) under a saddle roof (ridge 14.4; batch 10 of
    // 11/1756/1027), one of the Seewiesen group. A web search for the street found a holiday flat's photograph of one of
    // the group (which one is not sure): white render under a broad dark roof, a dark timber balcony across the gable.
    id: 'w117138725', name: 'the house Seewiesen C at Seewiesenstrasse 5',
    exclude: [{ x: 1261.4, z: -1990.1, r: 3 }],
    floor: 3.17, storey: 2.94, base: 2.12, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1265.63, -1995.47], [1252.75, -1995.44], [1252.75, -1992.2], [1251.58, -1992.2], [1251.56, -1984.54], [1268, -1984.55], [1271.22, -1986.51]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1269.95, 14.41, -1989.96, 1269.07, 14.41, -1989.96, 1272.25, 13, -1986.26],
        [1272.25, 13, -1986.26, 1269.07, 14.41, -1989.96, 1268.21, 12.07, -1983.8],
        [1269.07, 14.41, -1989.96, 1251.57, 14.41, -1989.95, 1268.21, 12.07, -1983.8],
        [1268.21, 12.07, -1983.8, 1251.57, 14.41, -1989.95, 1250.81, 12.07, -1983.79],
        [1250.81, 12.07, -1983.79, 1251.57, 14.41, -1989.95, 1250.82, 14.41, -1989.95],
        [1250.82, 14.41, -1989.95, 1251.57, 14.41, -1989.95, 1250.83, 13.39, -1992.95],
        [1250.83, 13.39, -1992.95, 1251.57, 14.41, -1989.95, 1252, 13.39, -1992.95],
        [1252, 12.28, -1996.19, 1252, 13.39, -1992.95, 1266.05, 12.27, -1996.22],
        [1252, 13.39, -1992.95, 1251.57, 14.41, -1989.95, 1266.05, 12.27, -1996.22],
        [1251.57, 14.41, -1989.95, 1269.07, 14.41, -1989.96, 1266.05, 12.27, -1996.22],
        [1269.07, 14.41, -1989.96, 1269.95, 14.41, -1989.96, 1266.05, 12.27, -1996.22]
      ]
    }],
    outline: [[1265.63, -1995.47], [1252.75, -1995.44], [1252.75, -1992.2], [1251.58, -1992.2], [1251.56, -1984.54], [1268, -1984.55], [1271.22, -1986.51]],
    balconies: [
      { on: [[1251.56, -1984.54], [1268, -1984.55]], s0: 0.5, s1: 15.75, floors: [6.11, 9.05], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1251.56, -1984.54], [1268, -1984.55]], s: 8.22, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1263.25, -1990.86, 15.31]]
  },
  {
    // Haus D of 2020 (Museumstrasse 22b, four storeys) under a flat roof of 20.4 and a stair tower's of 17.6 (batches 6
    // and 1 of 11/1756/1024). A web search found the builder's photographs of the new houses at Museumstrasse 22 (fairly
    // sure): pale grey-green render, dark frames, glass loggias.
    id: 'w1237213281', name: 'Haus D at Museumstrasse 22b',
    exclude: [{ x: 1264.1, z: -1658.4, r: 3 }, { x: 1251.8, z: -1660.6, r: 3 }],
    floor: 3.56, storey: 2.75, base: 2.51, colour: C.sage, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[1251.02, -1654.51], [1250.5, -1650.88], [1260.52, -1649.45], [1260.95, -1650.09], [1268.64, -1646.35], [1273.13, -1655.59], [1272.43, -1655.94], [1277.75, -1662.51], [1267.73, -1670.62], [1262.46, -1668.09], [1251.99, -1666.07], [1253.9, -1656.17]], top: 20.36 },
      { ring: [[1251.99, -1666.07], [1249.28, -1665.54], [1251.38, -1654.72], [1253.9, -1656.17]], top: 17.61 }
    ],
    roofs: [],
    outline: [[1251.02, -1654.51], [1250.5, -1650.88], [1260.52, -1649.45], [1260.95, -1650.09], [1268.64, -1646.35], [1273.13, -1655.59], [1272.43, -1655.94], [1277.75, -1662.51], [1267.73, -1670.62], [1262.46, -1668.09], [1249.28, -1665.54], [1251.38, -1654.72]],
    cornice: { out: 0.2, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[1250.5, -1650.88], [1260.52, -1649.45]], s0: 0.5, s1: 9.5, floors: [6.31, 9.06, 11.81, 14.56, 17.31], depth: 1.8, rail: 'glass' },
      { on: [[1260.95, -1650.09], [1268.64, -1646.35]], s0: 0.5, s1: 8, floors: [6.31, 9.06, 11.81, 14.56, 17.31], depth: 1.8, rail: 'glass' },
      { on: [[1272.43, -1655.94], [1277.75, -1662.51]], s0: 0.5, s1: 7.75, floors: [6.31, 9.06, 11.81, 14.56, 17.31], depth: 1.8, rail: 'glass' },
      { on: [[1249.28, -1665.54], [1251.38, -1654.72]], s0: 0.5, s1: 10.5, floors: [6.31, 9.06, 11.81, 14.56], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[1277.75, -1662.51], [1267.73, -1670.62]], s: 6.45, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of flats of 2020 (Seehornstrasse 9, four storeys) under a flat roof of 19.3 (batch 2 of 11/1756/1025). No
    // photograph that fits: greige render, larch on the top storey, dark frames and glass balconies are guessed.
    id: 'w127047352', name: 'the house at Seehornstrasse 9',
    exclude: [{ x: 1269.1, z: -1729.3, r: 3 }],
    floor: 2.8, storey: 2.7, base: 1.75, colour: C.greige, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    timber: { from: 16.3, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[1284.96, -1735.16], [1253.76, -1736.37], [1253.25, -1723.38], [1284.46, -1722.17]], top: 19.32 }
    ],
    roofs: [],
    outline: [[1284.96, -1735.16], [1253.76, -1736.37], [1253.25, -1723.38], [1284.46, -1722.17]],
    cornice: { out: 0.3, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[1253.25, -1723.38], [1284.46, -1722.17]], s0: 0.5, s1: 30.5, floors: [8.2, 10.9, 13.6, 16.3], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[1284.96, -1735.16], [1253.76, -1736.37]], s: 15.61, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The house at Pischastrasse 4 in the row of five (batch 0 of 11/1756/1025). No photograph that fits: white render,
    // green shutters and timber balconies to the south are guessed.
    id: 'w1527419581', name: 'the house at Pischastrasse 4',
    exclude: [],
    floor: 3.26, storey: 3.13, base: 2.21, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1257.73, -1761.39], [1269.24, -1769.32], [1273.79, -1762.72], [1281.06, -1767.73], [1286.21, -1760.23], [1273.22, -1751.29], [1270.61, -1755.09], [1271.69, -1755.84], [1269.6, -1758.88], [1260.68, -1752.74], [1258.23, -1756.29]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1255.69, 19.28, -1759.99, 1258.23, 19.26, -1756.29, 1260.68, 19.28, -1752.74],
        [1270.61, 19.28, -1755.09, 1273.22, 19.28, -1751.29, 1271.69, 19.28, -1755.83],
        [1260.68, 19.28, -1752.74, 1269.6, 19.28, -1758.88, 1255.69, 19.28, -1759.99],
        [1255.69, 19.28, -1759.99, 1269.6, 19.28, -1758.88, 1269.24, 19.28, -1769.32],
        [1269.24, 19.28, -1769.32, 1269.6, 19.28, -1758.88, 1273.79, 19.28, -1762.72],
        [1269.6, 19.28, -1758.88, 1271.69, 19.28, -1755.83, 1273.79, 19.28, -1762.72],
        [1281.06, 19.28, -1767.73, 1273.79, 19.28, -1762.72, 1286.21, 19.28, -1760.23],
        [1273.79, 19.28, -1762.72, 1271.69, 19.28, -1755.83, 1286.21, 19.28, -1760.23],
        [1271.69, 19.28, -1755.83, 1273.22, 19.28, -1751.29, 1286.21, 19.28, -1760.23]
      ]
    }],
    outline: [[1257.73, -1761.39], [1269.24, -1769.32], [1273.79, -1762.72], [1281.06, -1767.73], [1286.21, -1760.23], [1273.22, -1751.29], [1270.61, -1755.09], [1271.69, -1755.84], [1269.6, -1758.88], [1260.68, -1752.74], [1258.23, -1756.29]],
    balconies: [
      { on: [[1260.68, -1752.74], [1269.6, -1758.88]], s0: 0.5, s1: 10.25, floors: [6.39, 9.52, 12.65, 15.78], depth: 1.4, rail: 'timber' },
      { on: [[1273.22, -1751.29], [1286.21, -1760.23]], s0: 0.5, s1: 15.25, floors: [6.39, 9.52, 12.65, 15.78], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1269.24, -1769.32], [1257.73, -1761.39]], s: 6.99, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The holiday house Seewiesen D (Seewiesenstrasse 7, two storeys) under a saddle roof (ridge 14.5; batch 6 of
    // 11/1756/1027), one of the Seewiesen group. A web search for the street found a holiday flat's photograph of one of
    // the group (which one is not sure): white render under a broad dark roof, a dark timber balcony across the gable.
    id: 'w117138746', name: 'the house Seewiesen D at Seewiesenstrasse 7',
    exclude: [{ x: 1276.4, z: -1961.5, r: 3 }],
    floor: 3.47, storey: 2.95, base: 2.42, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1287.42, -1962.47], [1273.31, -1970.21], [1271.82, -1967.5], [1268.18, -1969.38], [1265.17, -1963.9], [1268.47, -1962.06], [1267.71, -1960.68], [1282.1, -1952.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1285.6, 14.47, -1957.08, 1284.72, 14.47, -1957.56, 1282.49, 12.36, -1951.43],
        [1266.35, 12.36, -1960.29, 1282.49, 12.36, -1951.43, 1267.11, 12.88, -1961.67],
        [1282.49, 12.36, -1951.43, 1284.72, 14.47, -1957.56, 1267.11, 12.88, -1961.67],
        [1284.72, 14.47, -1957.56, 1267.02, 14.46, -1967.27, 1267.11, 12.88, -1961.67],
        [1267.11, 12.88, -1961.67, 1267.02, 14.46, -1967.27, 1263.82, 12.88, -1963.51],
        [1263.82, 12.88, -1963.51, 1267.02, 14.46, -1967.27, 1266.15, 14.46, -1967.76],
        [1266.15, 14.46, -1967.76, 1267.02, 14.46, -1967.27, 1267.77, 13.51, -1970.71],
        [1267.77, 13.51, -1970.71, 1267.02, 14.46, -1967.27, 1271.42, 13.48, -1968.83],
        [1267.02, 14.46, -1967.27, 1284.72, 14.47, -1957.56, 1271.42, 13.48, -1968.83],
        [1272.92, 12.6, -1971.57, 1271.42, 13.48, -1968.83, 1288.77, 12.6, -1962.86],
        [1271.42, 13.48, -1968.83, 1284.72, 14.47, -1957.56, 1288.77, 12.6, -1962.86],
        [1284.72, 14.47, -1957.56, 1285.6, 14.47, -1957.08, 1288.77, 12.6, -1962.86]
      ]
    }],
    outline: [[1287.42, -1962.47], [1273.31, -1970.21], [1271.82, -1967.5], [1268.18, -1969.38], [1265.17, -1963.9], [1268.47, -1962.06], [1267.71, -1960.68], [1282.1, -1952.78]],
    balconies: [
      { on: [[1267.71, -1960.68], [1282.1, -1952.78]], s0: 0.5, s1: 15.75, floors: [6.42, 9.37], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1271.82, -1967.5], [1268.18, -1969.38]], s: 2.05, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1279.23, -1961.61, 15.37]]
  },
  {
    // Haus B of 2013 (Pischastrasse 4a) in the row of five (batch 0 of 11/1756/1025). No photograph that fits: broken
    // white render, larch on the top storey, dark frames and glass balconies are guessed.
    id: 'w127047328', name: 'Haus B at Pischastrasse 4a',
    exclude: [],
    floor: 3.93, storey: 2.68, base: 2.88, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    timber: { from: 17.33, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[1280.88, -1767.99], [1291.79, -1775.48], [1299.99, -1763.53], [1297.81, -1762.03], [1298.46, -1761.11], [1292.29, -1751.38]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1299.99, 20.37, -1763.53, 1291.79, 20.37, -1775.48, 1297.81, 20.37, -1762.03],
        [1291.79, 20.37, -1775.48, 1280.88, 20.37, -1767.99, 1297.81, 20.37, -1762.03],
        [1280.88, 20.37, -1767.99, 1292.29, 20.37, -1751.38, 1297.81, 20.37, -1762.03],
        [1292.29, 20.37, -1751.38, 1301.43, 20.37, -1756.88, 1297.81, 20.37, -1762.03]
      ]
    }],
    outline: [[1280.88, -1767.99], [1291.79, -1775.48], [1299.99, -1763.53], [1297.81, -1762.03], [1298.46, -1761.11], [1292.29, -1751.38]],
    doors: [
      { on: [[1291.79, -1775.48], [1280.88, -1767.99]], s: 6.62, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A long low building of 2000 (Flüelastrasse 11c) under a flat roof of 8.9 (batch 5 of 11/1756/1027). No photograph
    // that fits: light grey render, a row of small windows and garage doors are guessed.
    id: 'w117138648', name: 'the garages at Flüelastrasse 11c',
    exclude: [{ x: 1306.9, z: -1925.6, r: 3 }],
    floor: 3.1, storey: 2.76, base: 2.05, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.3, plinth: 0.35,
    winUpTo: 5.86,
    parts: [
      { ring: [[1324.6, -1929.62], [1324.31, -1938.88], [1289.26, -1919.63], [1293.24, -1912.39]], top: 8.92 }
    ],
    roofs: [],
    outline: [[1324.6, -1929.62], [1324.31, -1938.88], [1289.26, -1919.63], [1293.24, -1912.39]],
    doors: [
      { on: [[1324.6, -1929.62], [1324.31, -1938.88]], s: 4.63, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[1324.6, -1929.62], [1324.31, -1938.88]], s: 2.78, w: 3, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A long block of flats (the register has no address for its outline) under a flat roof of 20.0 (batch 1 of
    // 11/1756/1025). Mapillary's view of 2014 from the north-west across the Flüelastrasse shows a long white block with
    // bands of balconies (not sure it is this one): white render, balcony bands to the south.
    id: 'w127047329', name: 'the long block by the Flüelastrasse',
    exclude: [{ x: 1304.5, z: -1803.7, r: 3 }],
    floor: 3.33, storey: 2.73, base: 2.28, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1277.36, -1810.1], [1282, -1810.24], [1280.29, -1807.18], [1310.46, -1807.28], [1309.15, -1804.79], [1320.51, -1785.33], [1322.41, -1788.55], [1324.56, -1784.51], [1331.57, -1796.54], [1321.32, -1814.81], [1326.66, -1823.67], [1311.23, -1823.5], [1312.11, -1822.37], [1284.72, -1822.83]], top: 20 },
      { ring: [[1317.81, -1815.08], [1320.88, -1820.67], [1314.15, -1820.75]], top: 22.24 }
    ],
    roofs: [],
    outline: [[1277.36, -1810.1], [1282, -1810.24], [1280.29, -1807.18], [1310.46, -1807.28], [1309.15, -1804.79], [1320.51, -1785.33], [1322.41, -1788.55], [1324.56, -1784.51], [1331.57, -1796.54], [1321.32, -1814.81], [1326.66, -1823.67], [1311.23, -1823.5], [1312.11, -1822.37], [1284.72, -1822.83]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[1277.36, -1810.1], [1282, -1810.24]], s0: 0.5, s1: 4, floors: [6.06, 8.79, 11.52, 14.25, 16.98, 6.06, 8.79, 11.52, 14.25, 16.98, 6.06, 8.79, 11.52, 14.25, 16.98], depth: 1.8, rail: 'metal' },
      { on: [[1280.29, -1807.18], [1310.46, -1807.28]], s0: 0.5, s1: 29.5, floors: [6.06, 8.79, 11.52, 14.25, 16.98, 6.06, 8.79, 11.52, 14.25, 16.98, 6.06, 8.79, 11.52, 14.25, 16.98], depth: 1.8, rail: 'metal' },
      { on: [[1309.15, -1804.79], [1320.51, -1785.33]], s0: 0.5, s1: 22, floors: [6.06, 8.79, 11.52, 14.25, 16.98], depth: 1.8, rail: 'metal' },
      { on: [[1322.41, -1788.55], [1324.56, -1784.51]], s0: 0.5, s1: 4, floors: [6.06, 8.79, 11.52, 14.25, 16.98], depth: 1.8, rail: 'metal' },
      { on: [[1324.56, -1784.51], [1331.57, -1796.54]], s0: 9.5, s1: 13.25, floors: [6.06], depth: 1.8, rail: 'metal' },
      { on: [[1324.56, -1784.51], [1331.57, -1796.54]], s0: 0.5, s1: 13.25, floors: [8.79, 11.52, 14.25, 16.98], depth: 1.8, rail: 'metal' },
      { on: [[1321.32, -1814.81], [1326.66, -1823.67]], s0: 0.5, s1: 9.75, floors: [6.06, 8.79, 11.52, 14.25, 16.98], depth: 1.8, rail: 'metal' }
    ],
    doors: [
      { on: [[1326.66, -1823.67], [1311.23, -1823.5]], s: 7.72, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house of flats Pischa I of 1971 (Pischastrasse 6), the east end of the row of five (batch 0 of 11/1756/1025). No
    // photograph that fits: pale yellow render, brown shutters and timber balconies are guessed.
    id: 'w127047336', name: 'the Pischa I at Pischastrasse 6',
    exclude: [],
    floor: 4.35, storey: 2.87, base: 3.3, colour: C.paleYellow, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1298.46, -1761.11], [1301.12, -1757.32], [1305.09, -1759.7], [1307.83, -1755.11], [1310.68, -1756.81], [1309.51, -1758.77], [1318.5, -1764.14], [1324.27, -1754.5], [1320.63, -1752.33], [1319.72, -1753.84], [1314.75, -1750.86], [1318.47, -1744.63], [1308.99, -1738.97], [1306.91, -1742.46], [1308.45, -1743.39], [1304.29, -1750.35], [1300.71, -1748.21], [1299.15, -1750.71], [1298.03, -1750.05], [1295.93, -1753.57], [1292.29, -1751.38]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1314.37, 20.33, -1750.64, 1319.72, 20.33, -1753.84, 1312.92, 20.32, -1753.07],
        [1312.92, 20.32, -1753.07, 1319.72, 20.33, -1753.84, 1310.68, 20.32, -1756.81],
        [1309.51, 20.31, -1758.77, 1310.68, 20.32, -1756.81, 1318.5, 20.31, -1764.14],
        [1310.68, 20.32, -1756.81, 1319.72, 20.33, -1753.84, 1318.5, 20.31, -1764.14],
        [1318.5, 20.31, -1764.14, 1319.72, 20.33, -1753.84, 1324.27, 20.33, -1754.5],
        [1324.27, 20.33, -1754.5, 1319.72, 20.33, -1753.84, 1320.63, 20.33, -1752.33],
        [1292.29, 20.37, -1751.38, 1301.43, 20.37, -1756.88, 1297.81, 20.37, -1762.03],
        [1307.83, 19.05, -1755.11, 1305.09, 19.05, -1759.7, 1307, 19.05, -1754.61],
        [1312.92, 19.05, -1753.07, 1309.24, 19.05, -1750.87, 1314.37, 19.05, -1750.64],
        [1314.75, 19.05, -1750.86, 1314.37, 19.05, -1750.64, 1318.47, 19.05, -1744.63],
        [1306.91, 19.05, -1742.46, 1309, 19.05, -1738.97, 1308.45, 19.05, -1743.39],
        [1309, 19.05, -1738.97, 1318.47, 19.05, -1744.63, 1308.45, 19.05, -1743.39],
        [1318.47, 19.05, -1744.63, 1314.37, 19.05, -1750.64, 1308.45, 19.05, -1743.39],
        [1314.37, 19.05, -1750.64, 1309.24, 19.05, -1750.87, 1308.45, 19.05, -1743.39],
        [1308.45, 19.05, -1743.39, 1309.24, 19.05, -1750.87, 1304.29, 19.05, -1750.35],
        [1309.24, 19.05, -1750.87, 1307, 19.05, -1754.61, 1304.29, 19.05, -1750.35],
        [1300.66, 19.05, -1748.18, 1300.71, 19.05, -1748.21, 1299.15, 19.05, -1750.71],
        [1300.71, 19.05, -1748.21, 1303.93, 19.05, -1750.14, 1299.15, 19.05, -1750.71],
        [1298.03, 19.05, -1750.05, 1299.15, 19.05, -1750.71, 1295.93, 19.05, -1753.57],
        [1295.93, 19.05, -1753.57, 1299.15, 19.05, -1750.71, 1301.43, 19.05, -1756.87],
        [1299.15, 19.05, -1750.71, 1303.93, 19.05, -1750.14, 1301.43, 19.05, -1756.87],
        [1303.93, 19.05, -1750.14, 1304.29, 19.05, -1750.35, 1301.43, 19.05, -1756.87],
        [1304.29, 19.05, -1750.35, 1307, 19.05, -1754.61, 1301.43, 19.05, -1756.87],
        [1307, 19.05, -1754.61, 1305.09, 19.05, -1759.7, 1301.43, 19.05, -1756.87],
        [1305.09, 19.05, -1759.7, 1301.12, 19.05, -1757.32, 1301.43, 19.05, -1756.87],
        [1307, 20.33, -1754.61, 1309.24, 20.32, -1750.87, 1310.68, 20.33, -1756.81],
        [1310.68, 20.33, -1756.81, 1309.24, 20.32, -1750.87, 1312.92, 20.32, -1753.07]
      ]
    }],
    steps: [
      [1297.81, 20.37, -1762.03, 1301.43, 20.37, -1756.87, 1301.12, 19.05, -1757.32],
      [1301.12, 19.05, -1757.32, 1301.43, 20.37, -1756.87, 1301.43, 19.05, -1756.87],
      [1301.43, 19.05, -1756.87, 1301.43, 20.37, -1756.87, 1295.93, 19.05, -1753.57],
      [1301.43, 20.37, -1756.87, 1292.29, 20.37, -1751.38, 1295.93, 19.05, -1753.57],
      [1312.92, 19.05, -1753.07, 1314.37, 19.05, -1750.64, 1312.92, 20.32, -1753.07],
      [1312.92, 20.32, -1753.07, 1314.37, 19.05, -1750.64, 1314.37, 20.33, -1750.64],
      [1314.37, 19.05, -1750.64, 1314.75, 19.05, -1750.86, 1314.37, 20.33, -1750.64],
      [1314.37, 20.33, -1750.64, 1314.75, 19.05, -1750.86, 1319.72, 20.33, -1753.84],
      [1312.92, 20.32, -1753.07, 1310.68, 20.32, -1756.81, 1310.68, 20.33, -1756.81],
      [1310.68, 20.33, -1756.81, 1307.83, 19.05, -1755.11, 1307, 20.33, -1754.61],
      [1312.92, 19.05, -1753.07, 1312.92, 20.32, -1753.07, 1309.24, 19.05, -1750.87],
      [1312.92, 20.32, -1753.07, 1309.24, 20.32, -1750.87, 1309.24, 19.05, -1750.87],
      [1309.24, 19.05, -1750.87, 1309.24, 20.32, -1750.87, 1307, 19.05, -1754.61],
      [1309.24, 20.32, -1750.87, 1307, 20.33, -1754.61, 1307, 19.05, -1754.61],
      [1307, 20.33, -1754.61, 1307.83, 19.05, -1755.11, 1307, 19.05, -1754.61]
    ],
    outline: [[1298.46, -1761.11], [1301.12, -1757.32], [1305.09, -1759.7], [1307.83, -1755.11], [1310.68, -1756.81], [1309.51, -1758.77], [1318.5, -1764.14], [1324.27, -1754.5], [1320.63, -1752.33], [1319.72, -1753.84], [1314.75, -1750.86], [1318.47, -1744.63], [1308.99, -1738.97], [1306.91, -1742.46], [1308.45, -1743.39], [1304.29, -1750.35], [1300.71, -1748.21], [1299.15, -1750.71], [1298.03, -1750.05], [1295.93, -1753.57], [1292.29, -1751.38]],
    balconies: [
      { on: [[1292.29, -1751.38], [1295.93, -1753.57]], s0: 0.5, s1: 3.5, floors: [7.22, 10.09, 12.96, 15.83], depth: 1.4, rail: 'timber' },
      { on: [[1300.71, -1748.21], [1304.29, -1750.35]], s0: 0.5, s1: 3.5, floors: [7.22, 10.09, 12.96, 15.83], depth: 1.4, rail: 'timber' },
      { on: [[1308.99, -1738.97], [1318.47, -1744.63]], s0: 0.5, s1: 10.5, floors: [7.22, 10.09, 12.96, 15.83], depth: 1.4, rail: 'timber' },
      { on: [[1314.75, -1750.86], [1319.72, -1753.84]], s0: 0.5, s1: 5.25, floors: [7.22, 10.09, 12.96, 15.83], depth: 1.4, rail: 'timber' },
      { on: [[1320.63, -1752.33], [1324.27, -1754.5]], s0: 0.5, s1: 3.5, floors: [7.22, 10.09, 12.96, 15.83], depth: 1.4, rail: 'timber' },
      { on: [[1318.47, -1744.63], [1314.75, -1750.86]], s0: 0.5, s1: 6.75, floors: [7.22, 10.09, 12.96, 15.83], depth: 1.4, rail: 'timber' },
      { on: [[1324.27, -1754.5], [1318.5, -1764.14]], s0: 0.5, s1: 10.5, floors: [7.22, 10.09, 12.96, 15.83], depth: 1.4, rail: 'timber' },
      { on: [[1307.83, -1755.11], [1305.09, -1759.7]], s0: 0.5, s1: 4.75, floors: [7.22, 10.09, 12.96, 15.83], depth: 1.4, rail: 'timber' },
      { on: [[1301.12, -1757.32], [1298.46, -1761.11]], s0: 0.5, s1: 4, floors: [7.22, 10.09, 12.96, 15.83], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1301.12, -1757.32], [1298.46, -1761.11]], s: 2.32, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Two old houses of about 1900 (Seewiesenstrasse 9 and 11, Mehrfamilienhaus B and A, two storeys) under saddle roofs
    // (ridges 15.1 and 16.9; batches 1 and 0 of 11/1756/1027), the first batch holding both footprints OpenStreetMap draws
    // (w117138506, w1527419592). No photograph that fits: pale cream render, dark logs on the top storey and gables, green
    // shutters and carved balconies are guessed.
    id: 'w117138506', name: 'the houses at Seewiesenstrasse 9 and 11',
    exclude: [{ x: 1297.2, z: -1985, r: 3 }, { x: 1313.6, z: -1980.2, r: 3 }],
    floor: 3.64, storey: 3, base: 2.59, colour: C.paleCream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1527419592'],
    timber: { from: 9.64, colour: C.logs },
    parts: [
      { ring: [[1304.69, -1973.68], [1299.17, -1976.61], [1300.58, -1979.26], [1285.07, -1987.5], [1288.91, -1994.73], [1290.4, -1993.99], [1292.1, -1997.19], [1305.46, -1990.09], [1303.95, -1987.25], [1310.15, -1983.96]], roof: 0 },
      { ring: [[1306.3, -1972.81], [1304.69, -1973.67], [1311.92, -1987.28], [1322.64, -1981.58], [1319.09, -1974.91], [1315.41, -1976.87], [1313.63, -1973.51], [1308.16, -1976.28]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1308.09, 14.43, -1976.32, 1306.3, 13.01, -1972.82, 1308.16, 14.43, -1976.28],
        [1306.3, 13.01, -1972.82, 1306.32, 13.01, -1972.81, 1308.16, 14.43, -1976.28],
        [1308.59, 14.07, -1974.94, 1308.53, 14.07, -1974.97, 1306.73, 12.65, -1971.45],
        [1304.69, 13.01, -1973.68, 1307.17, 14.92, -1978.35, 1303.8, 13.01, -1974.14],
        [1303.33, 12.65, -1973.26, 1303.8, 13.01, -1974.14, 1297.82, 12.65, -1976.19],
        [1297.82, 12.65, -1976.19, 1303.8, 13.01, -1974.14, 1299.7, 14.09, -1979.73],
        [1303.8, 13.01, -1974.14, 1307.17, 14.92, -1978.35, 1299.7, 14.09, -1979.73],
        [1299.7, 14.09, -1979.73, 1307.17, 14.92, -1978.35, 1300.77, 14.92, -1981.75],
        [1301.48, 14.49, -1983.08, 1287.65, 15.13, -1992.37, 1299.7, 13.1, -1979.73],
        [1300.58, 13.1, -1979.26, 1299.7, 13.1, -1979.73, 1300.11, 12.73, -1978.38],
        [1300.11, 12.73, -1978.38, 1299.7, 13.1, -1979.73, 1283.71, 12.73, -1987.09],
        [1299.7, 13.1, -1979.73, 1287.65, 15.13, -1992.37, 1283.71, 12.73, -1987.09],
        [1283.71, 12.73, -1987.09, 1287.65, 15.13, -1992.37, 1286.77, 15.13, -1992.84],
        [1286.77, 15.13, -1992.84, 1287.65, 15.13, -1992.37, 1288.48, 13.93, -1996.06],
        [1288.48, 13.93, -1996.06, 1287.65, 15.13, -1992.37, 1289.97, 13.92, -1995.32],
        [1291.68, 12.73, -1998.54, 1289.97, 13.92, -1995.32, 1306.81, 12.73, -1990.51],
        [1306.81, 12.73, -1990.51, 1289.97, 13.92, -1995.32, 1304.83, 14.11, -1986.78],
        [1304.83, 14.11, -1986.78, 1289.97, 13.92, -1995.32, 1303.36, 15.13, -1984.03],
        [1289.97, 13.92, -1995.32, 1287.65, 15.13, -1992.37, 1303.36, 15.13, -1984.03],
        [1287.65, 15.13, -1992.37, 1301.48, 14.49, -1983.08, 1303.36, 15.13, -1984.03],
        [1303.36, 15.13, -1984.03, 1301.48, 14.49, -1983.08, 1302.8, 14.69, -1982.97],
        [1305.18, 14.7, -1981.75, 1302.8, 14.69, -1982.97, 1304.91, 14.49, -1981.25],
        [1302.8, 14.69, -1982.97, 1301.48, 14.49, -1983.08, 1304.91, 14.49, -1981.25],
        [1301.48, 14.49, -1983.08, 1300.77, 14.92, -1981.75, 1304.91, 14.49, -1981.25],
        [1300.77, 14.92, -1981.75, 1307.17, 14.92, -1978.35, 1304.91, 14.49, -1981.25],
        [1307.17, 14.92, -1978.35, 1307.79, 14.54, -1979.52, 1304.91, 14.49, -1981.25],
        [1304.91, 14.49, -1981.25, 1307.79, 14.54, -1979.52, 1305.18, 14.34, -1981.75],
        [1307.79, 14.54, -1979.52, 1310.15, 13.12, -1983.96, 1305.18, 14.34, -1981.75],
        [1302.8, 14.35, -1982.97, 1305.18, 14.34, -1981.75, 1304.83, 13.12, -1986.78],
        [1305.18, 14.34, -1981.75, 1310.15, 13.12, -1983.96, 1304.83, 13.12, -1986.78],
        [1310.15, 13.12, -1983.96, 1310.62, 12.84, -1984.84, 1304.83, 13.12, -1986.78],
        [1310.62, 12.84, -1984.84, 1304.42, 12.84, -1988.13, 1304.83, 13.12, -1986.78],
        [1304.42, 12.84, -1988.13, 1303.95, 13.12, -1987.25, 1304.83, 13.12, -1986.78]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1308.16, 14.88, -1976.28, 1306.32, 13.47, -1972.81, 1308.53, 14.53, -1974.97],
        [1308.53, 14.53, -1974.97, 1306.32, 13.47, -1972.81, 1306.73, 13.1, -1971.45],
        [1306.32, 13.47, -1972.81, 1306.3, 13.47, -1972.82, 1306.73, 13.1, -1971.45],
        [1306.73, 13.1, -1971.45, 1306.3, 13.47, -1972.82, 1303.33, 13.1, -1973.26],
        [1303.8, 13.47, -1974.14, 1303.33, 13.1, -1973.26, 1304.69, 13.47, -1973.68],
        [1303.33, 13.1, -1973.26, 1306.3, 13.47, -1972.82, 1304.69, 13.47, -1973.68],
        [1306.3, 13.47, -1972.82, 1308.09, 14.88, -1976.32, 1304.69, 13.47, -1973.68],
        [1304.69, 13.47, -1973.68, 1308.09, 14.88, -1976.32, 1307.17, 15.38, -1978.35],
        [1308.09, 14.88, -1976.32, 1308.16, 14.88, -1976.28, 1307.17, 15.38, -1978.35],
        [1308.16, 14.88, -1976.28, 1309.14, 16.89, -1982.06, 1307.17, 15.38, -1978.35],
        [1306.29, 15.38, -1978.82, 1307.17, 15.38, -1978.35, 1308.26, 16.89, -1982.52],
        [1307.17, 15.38, -1978.35, 1309.14, 16.89, -1982.06, 1308.26, 16.89, -1982.52],
        [1308.26, 16.89, -1982.52, 1309.14, 16.89, -1982.06, 1311.5, 14.57, -1988.64],
        [1309.14, 16.89, -1982.06, 1319.86, 16.89, -1976.36, 1311.5, 14.57, -1988.64],
        [1311.5, 14.57, -1988.64, 1319.86, 16.89, -1976.36, 1323.99, 14.57, -1982],
        [1323.99, 14.57, -1982, 1319.86, 16.89, -1976.36, 1320.75, 16.89, -1975.89],
        [1320.75, 16.89, -1975.89, 1319.86, 16.89, -1976.36, 1319.51, 15.94, -1973.56],
        [1319.51, 15.94, -1973.56, 1319.86, 16.89, -1976.36, 1315.82, 15.94, -1975.52],
        [1319.86, 16.89, -1976.36, 1309.14, 16.89, -1982.06, 1315.82, 15.94, -1975.52],
        [1309.14, 16.89, -1982.06, 1308.16, 14.88, -1976.28, 1315.82, 15.94, -1975.52],
        [1308.16, 14.88, -1976.28, 1308.53, 14.53, -1974.97, 1315.82, 15.94, -1975.52],
        [1308.53, 14.53, -1974.97, 1314.05, 14.57, -1972.18, 1315.82, 15.94, -1975.52]
      ]
    }],
    steps: [
      [1304.91, 14.49, -1981.25, 1305.18, 14.34, -1981.75, 1305.18, 14.7, -1981.75],
      [1305.18, 14.7, -1981.75, 1305.18, 14.34, -1981.75, 1302.8, 14.69, -1982.97],
      [1305.18, 14.34, -1981.75, 1302.8, 14.35, -1982.97, 1302.8, 14.69, -1982.97],
      [1302.8, 14.69, -1982.97, 1302.8, 14.35, -1982.97, 1303.36, 15.13, -1984.03],
      [1302.8, 14.35, -1982.97, 1304.83, 13.12, -1986.78, 1303.36, 15.13, -1984.03],
      [1303.36, 15.13, -1984.03, 1304.83, 13.12, -1986.78, 1304.83, 14.11, -1986.78],
      [1301.48, 14.49, -1983.08, 1299.7, 13.1, -1979.73, 1300.77, 14.92, -1981.75],
      [1300.77, 14.92, -1981.75, 1299.7, 13.1, -1979.73, 1299.7, 14.09, -1979.73]
    ],
    outline: [[1310.15, -1983.96], [1303.95, -1987.25], [1305.46, -1990.09], [1292.1, -1997.19], [1290.4, -1993.99], [1288.91, -1994.73], [1285.07, -1987.5], [1300.58, -1979.26], [1299.17, -1976.61], [1306.3, -1972.81], [1308.16, -1976.28], [1313.63, -1973.51], [1315.41, -1976.87], [1319.09, -1974.91], [1322.64, -1981.58], [1311.92, -1987.28]],
    balconies: [
      { on: [[1285.07, -1987.5], [1300.58, -1979.26]], s0: 0.5, s1: 17, floors: [6.64, 9.64], depth: 1.2, rail: 'carved' },
      { on: [[1299.17, -1976.61], [1304.69, -1973.68]], s0: 0.5, s1: 5.5, floors: [6.64, 9.64], depth: 1.2, rail: 'carved' },
      { on: [[1308.16, -1976.28], [1313.63, -1973.51]], s0: 0.5, s1: 5.5, floors: [6.64, 9.64], depth: 1.2, rail: 'carved' },
      { on: [[1315.41, -1976.87], [1319.09, -1974.91]], s0: 0.5, s1: 3.5, floors: [9.64, 12.64], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[1308.16, -1976.28], [1313.63, -1973.51]], s: 3.07, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1292.15, -1988.96, 16.03]]
  },
  {
    // A house of three storeys (Flüelastrasse 17) under a saddle roof (ridge 17.5, eaves 13.3; batch 1 of 11/1756/1026).
    // No photograph that fits: white render, brown shutters, larch on its gable and a timber balcony to the south are
    // guessed.
    id: 'w117138622', name: 'the house at Flüelastrasse 17',
    exclude: [{ x: 1349.7, z: -1887.8, r: 3 }],
    floor: 5.18, storey: 2.73, base: 4.13, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 10.64, colour: C.larch },
    parts: [
      { ring: [[1356.98, -1887.07], [1357.76, -1892.63], [1343.57, -1894.59], [1341.72, -1881.23], [1354.99, -1880.9], [1355.99, -1887.2]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1355.84, 13.81, -1879.88, 1348.23, 17.53, -1881.07, 1348.09, 17.53, -1880.07],
        [1348.09, 17.53, -1880.07, 1348.23, 17.53, -1881.07, 1340.58, 14.16, -1880.26],
        [1340.58, 14.16, -1880.26, 1348.23, 17.53, -1881.07, 1342.71, 14.17, -1895.71],
        [1348.23, 17.53, -1881.07, 1349.97, 17.53, -1893.7, 1342.71, 14.17, -1895.71],
        [1342.71, 14.17, -1895.71, 1349.97, 17.53, -1893.7, 1350.11, 17.53, -1894.69],
        [1350.11, 17.53, -1894.69, 1349.97, 17.53, -1893.7, 1358.88, 13.25, -1893.48],
        [1357.84, 13.25, -1885.94, 1358.88, 13.25, -1893.48, 1356.82, 13.75, -1886.08],
        [1358.88, 13.25, -1893.48, 1349.97, 17.53, -1893.7, 1356.82, 13.75, -1886.08],
        [1349.97, 17.53, -1893.7, 1348.23, 17.53, -1881.07, 1356.82, 13.75, -1886.08],
        [1348.23, 17.53, -1881.07, 1355.84, 13.81, -1879.88, 1356.82, 13.75, -1886.08]
      ]
    }],
    outline: [[1356.98, -1887.07], [1357.76, -1892.63], [1343.57, -1894.59], [1341.72, -1881.23], [1354.99, -1880.9], [1355.99, -1887.2]],
    balconies: [
      { on: [[1341.72, -1881.23], [1354.99, -1880.9]], s0: 0.5, s1: 12.75, floors: [7.91, 10.64], depth: 1.3, rail: 'timber' },
      { on: [[1341.72, -1881.23], [1354.99, -1880.9]], s0: 2.75, s1: 10, floors: [13.37], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1354.99, -1880.9], [1355.99, -1887.2]], s: 3.19, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1349.69, -1885.06, 18.43]]
  },
  {
    // The houses of 1987 at Flüelastrasse 19 (19, 19.1 and 19.2) under several saddle roofs (ridges 14.3–18.7; batches 7,
    // 6, 4, 2 and 1 of 11/1757/1026), one outline under all of them. Mapillary's view of 2014 from the south along the
    // Flüelastrasse shows it: white render, broad timber balconies and dark eaves under a brown roof (fairly sure).
    id: 'w117138697', name: 'the houses at Flüelastrasse 19',
    exclude: [{ x: 1381, z: -1905.2, r: 3 }, { x: 1382.7, z: -1891.8, r: 3 }, { x: 1387.7, z: -1897, r: 3 }, { x: 1381.1, z: -1911.9, r: 3 }, { x: 1387.7, z: -1903.7, r: 3 }],
    floor: 5.85, storey: 2.65, base: 4.8, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1373.1, -1887.06], [1374.9, -1898.06], [1381.3, -1896.86], [1382.7, -1896.86], [1383.3, -1897.46], [1383.9, -1900.66], [1383.7, -1901.26], [1383.1, -1901.46], [1381.1, -1899.86], [1380.5, -1899.86], [1375.7, -1906.46], [1376.3, -1906.86], [1376.5, -1907.86], [1374.5, -1910.26], [1374.9, -1911.26], [1382.9, -1916.86], [1387.7, -1910.26], [1387.3, -1909.46], [1384.3, -1907.46], [1384.3, -1906.06], [1385.5, -1904.46], [1386.5, -1904.26], [1389.5, -1906.46], [1391.7, -1903.46], [1388.7, -1900.86], [1389.3, -1900.06], [1392.1, -1899.66], [1391.5, -1895.86], [1392.3, -1894.86], [1390.9, -1886.26], [1390.7, -1885.86], [1390.1, -1885.86], [1384.5, -1886.86], [1382.9, -1885.26]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1378.48, 17.04, -1903.56, 1383.2, 17.04, -1907.04, 1381.26, 15.29, -1911.35],
        [1381.26, 15.29, -1911.35, 1383.2, 17.04, -1907.04, 1384, 17.04, -1907.64],
        [1384, 17.04, -1907.64, 1383.2, 17.04, -1907.04, 1386.96, 15.06, -1903.63],
        [1386.96, 15.06, -1903.63, 1383.2, 17.04, -1907.04, 1380.63, 15.06, -1898.96],
        [1383.2, 17.04, -1907.04, 1378.48, 17.04, -1903.56, 1380.63, 15.06, -1898.96],
        [1380.63, 15.06, -1898.96, 1378.48, 17.04, -1903.56, 1377.67, 17.04, -1902.96],
        [1377.67, 17.04, -1902.96, 1378.48, 17.04, -1903.56, 1374.93, 15.29, -1906.67],
        [1378.48, 17.04, -1903.56, 1381.26, 15.29, -1911.35, 1374.93, 15.29, -1906.67],
        [1379.64, 17.58, -1896.44, 1379.81, 17.65, -1896.29, 1384.25, 17.58, -1895.64],
        [1379.81, 17.65, -1896.29, 1384.2, 17.62, -1895.59, 1384.25, 17.58, -1895.64],
        [1381.34, 18.7, -1886.52, 1382.74, 18.62, -1893.79, 1382.54, 18.7, -1893.98],
        [1382.54, 18.7, -1893.98, 1382.74, 18.62, -1893.79, 1382.66, 18.72, -1894],
        [1382.74, 18.62, -1893.79, 1382.8, 18.62, -1894.15, 1382.66, 18.72, -1894],
        [1382.66, 18.72, -1894, 1382.8, 18.62, -1894.15, 1382.56, 18.7, -1894.06],
        [1382.56, 18.7, -1894.06, 1382.8, 18.62, -1894.15, 1382.84, 18.7, -1895.81],
        [1383.07, 18.7, -1897.29, 1382.84, 18.7, -1895.81, 1392.93, 15.24, -1895.71],
        [1382.84, 18.7, -1895.81, 1382.8, 18.62, -1894.15, 1392.93, 15.24, -1895.71],
        [1382.8, 18.62, -1894.15, 1382.74, 18.62, -1893.79, 1392.93, 15.24, -1895.71],
        [1391.24, 15.24, -1885.18, 1392.93, 15.24, -1895.71, 1384.57, 17.58, -1886.25],
        [1392.93, 15.24, -1895.71, 1382.74, 18.62, -1893.79, 1384.57, 17.58, -1886.25],
        [1382.74, 18.62, -1893.79, 1381.34, 18.7, -1886.52, 1384.57, 17.58, -1886.25],
        [1384.57, 17.58, -1886.25, 1381.34, 18.7, -1886.52, 1383.35, 17.91, -1884.68],
        [1383.35, 17.91, -1884.68, 1381.34, 18.7, -1886.52, 1381.11, 18.7, -1885.04],
        [1381.11, 18.7, -1885.04, 1381.34, 18.7, -1886.52, 1372.5, 15.72, -1886.42],
        [1383.07, 18.7, -1897.29, 1374.47, 15.72, -1898.67, 1379.64, 17.58, -1896.44],
        [1379.64, 17.58, -1896.44, 1374.47, 15.72, -1898.67, 1375.33, 16.09, -1897.18],
        [1375.33, 16.09, -1897.18, 1374.47, 15.72, -1898.67, 1374.63, 16.07, -1893.11],
        [1374.47, 15.72, -1898.67, 1372.5, 15.72, -1886.42, 1374.63, 16.07, -1893.11],
        [1374.63, 16.07, -1893.11, 1372.5, 15.72, -1886.42, 1378.98, 17.58, -1892.36],
        [1372.5, 15.72, -1886.42, 1381.34, 18.7, -1886.52, 1378.98, 17.58, -1892.36],
        [1381.34, 18.7, -1886.52, 1382.54, 18.7, -1893.98, 1378.98, 17.58, -1892.36],
        [1374.63, 17.58, -1893.11, 1378.98, 17.58, -1892.36, 1375.01, 18.72, -1895.32],
        [1378.98, 17.58, -1892.36, 1382.54, 18.7, -1893.98, 1375.01, 18.72, -1895.32],
        [1382.54, 18.7, -1893.98, 1382.66, 18.72, -1894, 1375.01, 18.72, -1895.32],
        [1382.66, 18.72, -1894, 1382.56, 18.7, -1894.06, 1375.01, 18.72, -1895.32],
        [1375.33, 17.58, -1897.18, 1375.01, 18.72, -1895.32, 1379.64, 17.58, -1896.44],
        [1379.64, 17.58, -1896.44, 1375.01, 18.72, -1895.32, 1379.81, 17.65, -1896.29],
        [1375.01, 18.72, -1895.32, 1382.56, 18.7, -1894.06, 1379.81, 17.65, -1896.29],
        [1382.56, 18.7, -1894.06, 1382.84, 18.7, -1895.81, 1379.81, 17.65, -1896.29],
        [1382.84, 18.7, -1895.81, 1383.07, 18.7, -1897.29, 1379.81, 17.65, -1896.29],
        [1383.07, 18.7, -1897.29, 1379.64, 17.58, -1896.44, 1379.81, 17.65, -1896.29],
        [1386.46, 15.89, -1901.22, 1386.33, 15.89, -1900.48, 1392.88, 14.03, -1900.11],
        [1390.87, 14.22, -1892.34, 1391.52, 14.03, -1892.23, 1391.21, 14.22, -1894.46],
        [1391.52, 14.03, -1892.23, 1392.88, 14.03, -1900.11, 1391.21, 14.22, -1894.46],
        [1391.21, 14.22, -1894.46, 1392.88, 14.03, -1900.11, 1391.15, 14.24, -1894.47],
        [1392.88, 14.03, -1900.11, 1386.33, 15.89, -1900.48, 1391.15, 14.24, -1894.47],
        [1391.15, 14.24, -1894.47, 1386.33, 15.89, -1900.48, 1385.45, 15.89, -1895.39],
        [1385.45, 15.89, -1895.39, 1386.33, 15.89, -1900.48, 1383.12, 15.1, -1895.76],
        [1382.38, 14.85, -1895.88, 1383.12, 15.1, -1895.76, 1383.39, 14.84, -1901.75],
        [1383.12, 15.1, -1895.76, 1386.33, 15.89, -1900.48, 1383.39, 14.84, -1901.75],
        [1386.33, 15.89, -1900.48, 1386.46, 15.89, -1901.22, 1383.39, 14.84, -1901.75],
        [1383.15, 13.42, -1907.1, 1384.89, 14.34, -1913.2, 1381.05, 14.26, -1909.95],
        [1384.89, 14.34, -1913.2, 1377.22, 14.34, -1907.53, 1381.05, 14.26, -1909.95],
        [1381.05, 14.26, -1909.95, 1377.22, 14.34, -1907.53, 1377.41, 14.26, -1907.26],
        [1377.41, 14.26, -1907.26, 1377.22, 14.34, -1907.53, 1376.61, 14.26, -1906.67],
        [1376.61, 14.26, -1906.67, 1377.22, 14.34, -1907.53, 1376.41, 14.34, -1906.94],
        [1376.41, 14.34, -1906.94, 1377.22, 14.34, -1907.53, 1373.56, 13.27, -1910.8],
        [1373.56, 13.27, -1910.8, 1377.22, 14.34, -1907.53, 1382.84, 13.27, -1917.66],
        [1377.22, 14.34, -1907.53, 1384.89, 14.34, -1913.2, 1382.84, 13.27, -1917.66],
        [1382.84, 13.27, -1917.66, 1384.89, 14.34, -1913.2, 1385.7, 14.34, -1913.79],
        [1385.7, 14.34, -1913.79, 1384.89, 14.34, -1913.2, 1388.59, 13.18, -1909.88],
        [1384.89, 14.34, -1913.2, 1383.15, 13.42, -1907.1, 1388.59, 13.18, -1909.88],
        [1383.15, 13.42, -1907.1, 1383.75, 13.18, -1906.3, 1388.59, 13.18, -1909.88],
        [1383.96, 11.62, -1900.64, 1384, 11.67, -1900.88, 1382.99, 12.03, -1901.95],
        [1384, 11.67, -1900.88, 1384.46, 11.58, -1900.81, 1382.99, 12.03, -1901.95],
        [1382.99, 12.03, -1901.95, 1384.46, 11.58, -1900.81, 1385.56, 12.03, -1903.84],
        [1384.46, 11.58, -1900.81, 1387.7, 10.99, -1900.25, 1385.56, 12.03, -1903.84],
        [1387.7, 10.99, -1900.25, 1388.39, 10.87, -1900.13, 1385.56, 12.03, -1903.84],
        [1388.39, 10.87, -1900.13, 1392.52, 10.87, -1903.18, 1385.56, 12.03, -1903.84],
        [1385.34, 12.12, -1904.14, 1385.56, 12.03, -1903.84, 1389.53, 12.12, -1907.23],
        [1385.56, 12.03, -1903.84, 1392.52, 10.87, -1903.18, 1389.53, 12.12, -1907.23]
      ]
    }],
    outline: [[1373.1, -1887.06], [1374.9, -1898.06], [1381.3, -1896.86], [1382.7, -1896.86], [1383.3, -1897.46], [1383.9, -1900.66], [1383.7, -1901.26], [1383.1, -1901.46], [1381.1, -1899.86], [1380.5, -1899.86], [1375.7, -1906.46], [1376.3, -1906.86], [1376.5, -1907.86], [1374.5, -1910.26], [1374.9, -1911.26], [1382.9, -1916.86], [1387.7, -1910.26], [1387.3, -1909.46], [1384.3, -1907.46], [1384.3, -1906.06], [1385.5, -1904.46], [1386.5, -1904.26], [1389.5, -1906.46], [1391.7, -1903.46], [1388.7, -1900.86], [1389.3, -1900.06], [1392.1, -1899.66], [1391.5, -1895.86], [1392.3, -1894.86], [1390.9, -1886.26], [1390.7, -1885.86], [1390.1, -1885.86], [1384.5, -1886.86], [1382.9, -1885.26]],
    balconies: [
      { on: [[1384.5, -1886.86], [1390.1, -1885.86]], s0: 0.5, s1: 5, floors: [8.5, 11.15], depth: 1.4, rail: 'timber' },
      { on: [[1384.5, -1886.86], [1390.1, -1885.86]], s0: 0.5, s1: 3.75, floors: [13.8], depth: 1.4, rail: 'timber' },
      { on: [[1373.1, -1887.06], [1382.9, -1885.26]], s0: 0.5, s1: 9.25, floors: [8.5, 11.15], depth: 1.4, rail: 'timber' },
      { on: [[1373.1, -1887.06], [1382.9, -1885.26]], s0: 1.25, s1: 9.25, floors: [13.8], depth: 1.4, rail: 'timber' },
      { on: [[1375.7, -1906.46], [1380.5, -1899.86]], s0: 0.5, s1: 7.5, floors: [8.5, 11.15], depth: 1.4, rail: 'timber' },
      { on: [[1375.7, -1906.46], [1380.5, -1899.86]], s0: 2, s1: 5.75, floors: [13.8], depth: 1.4, rail: 'timber' },
      { on: [[1374.9, -1898.06], [1373.1, -1887.06]], s0: 0.5, s1: 10.5, floors: [8.5, 11.15], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[1383.9, -1900.66], [1383.3, -1897.46]], s: 1.63, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1381.5, -1893.14, 19.62]]
  },
  {
    // A house of flats of 2005 (Stillistrasse 8, three storeys) under three saddle roofs (ridges 17.4, 19.4, 17.9; batches
    // 4, 3 and 0 of 11/1758/1027), one outline under all of them. A web search for the address found a holiday flat's
    // photograph of a house of this kind beside the Stillistrasse's barns (not sure it is this one): white render, larch
    // on the top storey, dark glass balconies; the slate-grey roof is guessed.
    id: 'w127047330', name: 'the flats at Stillistrasse 8',
    exclude: [{ x: 1581.8, z: -2001.7, r: 3 }, { x: 1566.6, z: -2002.8, r: 3 }, { x: 1575.1, z: -2005.5, r: 3 }],
    floor: 5.84, storey: 2.65, base: 4.79, colour: C.white, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    timber: { from: 11.14, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[1558.84, -2000.82], [1567.04, -2011.22], [1570.64, -2008.42], [1571.44, -2008.62], [1573.04, -2010.62], [1577.04, -2007.42], [1578.24, -2008.02], [1580.44, -2011.02], [1590.44, -2003.22], [1590.04, -2002.22], [1585.04, -1996.22], [1584.44, -1995.02], [1584.04, -1994.62], [1583.04, -1995.02], [1582.44, -1994.82], [1580.84, -1992.42], [1580.04, -1992.62], [1579.44, -1993.42], [1573.24, -1998.02], [1572.44, -1997.82], [1570.84, -1995.42], [1568.84, -1996.82], [1566.64, -1994.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1591.31, 13.56, -2003.15, 1585.44, 17.36, -1997.23, 1586.22, 17.36, -1996.62],
        [1586.22, 17.36, -1996.62, 1585.44, 17.36, -1997.23, 1583.93, 15.42, -1993.68],
        [1583.93, 15.42, -1993.68, 1585.44, 17.36, -1997.23, 1582.95, 15.42, -1994.43],
        [1572.27, 13.52, -1998.13, 1580.7, 13.52, -1991.55, 1572.89, 14.04, -1998.92],
        [1580.7, 13.52, -1991.55, 1582.95, 15.42, -1994.43, 1572.89, 14.04, -1998.92],
        [1572.89, 14.04, -1998.92, 1582.95, 15.42, -1994.43, 1574.44, 15.35, -2000.9],
        [1574.44, 15.35, -2000.9, 1582.95, 15.42, -1994.43, 1576.33, 16.95, -2003.33],
        [1582.95, 15.42, -1994.43, 1585.44, 17.36, -1997.23, 1576.33, 16.95, -2003.33],
        [1576.33, 16.95, -2003.33, 1585.44, 17.36, -1997.23, 1576.12, 17.36, -2004.5],
        [1576.12, 17.36, -2004.5, 1585.44, 17.36, -1997.23, 1577.37, 16.95, -2004.66],
        [1577.37, 16.95, -2004.66, 1585.44, 17.36, -1997.23, 1578.3, 16.26, -2005.85],
        [1585.44, 17.36, -1997.23, 1591.31, 13.56, -2003.15, 1578.3, 16.26, -2005.85],
        [1576.66, 16.26, -2007.13, 1577.45, 16.26, -2006.51, 1580.27, 13.56, -2011.76],
        [1577.45, 16.26, -2006.51, 1578.3, 16.26, -2005.85, 1580.27, 13.56, -2011.76],
        [1578.3, 16.26, -2005.85, 1591.31, 13.56, -2003.15, 1580.27, 13.56, -2011.76],
        [1568.9, 17.42, -1996.22, 1564.23, 19.35, -1996.99, 1566.95, 17.39, -1993.61],
        [1566.95, 17.39, -1993.61, 1564.23, 19.35, -1996.99, 1563.61, 19.35, -1996.21],
        [1563.61, 19.35, -1996.21, 1564.23, 19.35, -1996.99, 1558.04, 16.29, -2000.55],
        [1558.04, 16.29, -2000.55, 1564.23, 19.35, -1996.99, 1566.99, 16.29, -2012.02],
        [1564.23, 19.35, -1996.99, 1571.94, 19.35, -2006.88, 1566.99, 16.29, -2012.02],
        [1566.99, 16.29, -2012.02, 1571.94, 19.35, -2006.88, 1572.56, 19.35, -2007.67],
        [1575.08, 17.87, -2005.71, 1572.56, 19.35, -2007.67, 1574.46, 17.87, -2004.92],
        [1572.56, 19.35, -2007.67, 1571.94, 19.35, -2006.88, 1574.46, 17.87, -2004.92],
        [1574.46, 17.87, -2004.92, 1571.94, 19.35, -2006.88, 1572.51, 17.87, -2002.41],
        [1571.94, 19.35, -2006.88, 1564.23, 19.35, -1996.99, 1572.51, 17.87, -2002.41],
        [1564.23, 19.35, -1996.99, 1568.9, 17.42, -1996.22, 1572.51, 17.87, -2002.41],
        [1574.44, 16.73, -2000.9, 1572.51, 17.87, -2002.41, 1573.82, 16.73, -2000.12],
        [1572.51, 17.87, -2002.41, 1568.9, 17.42, -1996.22, 1573.82, 16.73, -2000.12],
        [1574.61, 16.27, -1999.5, 1573.82, 16.73, -2000.12, 1570.86, 16.27, -1994.69],
        [1573.82, 16.73, -2000.12, 1568.9, 17.42, -1996.22, 1570.86, 16.27, -1994.69],
        [1572.87, 16.04, -2011.35, 1576.37, 17.88, -2007.36, 1576.98, 17.88, -2008.15],
        [1576.98, 17.88, -2008.15, 1576.37, 17.88, -2007.36, 1579.7, 16.28, -2006.02],
        [1578.78, 16.28, -2004.84, 1579.7, 16.28, -2006.02, 1577.37, 16.75, -2004.66],
        [1579.7, 16.28, -2006.02, 1576.37, 17.88, -2007.36, 1577.37, 16.75, -2004.66],
        [1577.37, 16.75, -2004.66, 1576.37, 17.88, -2007.36, 1576.12, 17.16, -2004.5],
        [1576.37, 17.88, -2007.36, 1575.08, 17.88, -2005.71, 1576.12, 17.16, -2004.5],
        [1573.82, 16.75, -2000.12, 1574.61, 16.28, -1999.5, 1574.44, 16.75, -2000.9],
        [1574.61, 16.28, -1999.5, 1576.57, 16.28, -2002.01, 1574.44, 16.75, -2000.9],
        [1576.57, 16.28, -2002.01, 1576.33, 16.75, -2003.33, 1574.44, 16.75, -2000.9],
        [1574.44, 16.75, -2000.9, 1576.33, 16.75, -2003.33, 1572.51, 17.88, -2002.41],
        [1572.51, 17.88, -2002.41, 1576.33, 16.75, -2003.33, 1574.46, 17.88, -2004.92],
        [1576.33, 16.75, -2003.33, 1576.12, 17.16, -2004.5, 1574.46, 17.88, -2004.92],
        [1576.12, 17.16, -2004.5, 1575.08, 17.88, -2005.71, 1574.46, 17.88, -2004.92],
        [1574.46, 17.88, -2004.92, 1575.08, 17.88, -2005.71, 1571.14, 16.4, -2007.51],
        [1575.08, 17.88, -2005.71, 1576.37, 17.88, -2007.36, 1571.14, 16.4, -2007.51],
        [1576.37, 17.88, -2007.36, 1572.87, 16.04, -2011.35, 1571.14, 16.4, -2007.51],
        [1571.14, 16.4, -2007.51, 1572.87, 16.04, -2011.35, 1570.35, 16.04, -2008.13]
      ]
    }],
    outline: [[1558.84, -2000.82], [1567.04, -2011.22], [1570.64, -2008.42], [1571.44, -2008.62], [1573.04, -2010.62], [1577.04, -2007.42], [1578.24, -2008.02], [1580.44, -2011.02], [1590.44, -2003.22], [1590.04, -2002.22], [1585.04, -1996.22], [1584.44, -1995.02], [1584.04, -1994.62], [1583.04, -1995.02], [1582.44, -1994.82], [1580.84, -1992.42], [1580.04, -1992.62], [1579.44, -1993.42], [1573.24, -1998.02], [1572.44, -1997.82], [1570.84, -1995.42], [1568.84, -1996.82], [1566.64, -1994.42]],
    balconies: [
      { on: [[1573.24, -1998.02], [1579.44, -1993.42]], s0: 0.5, s1: 7, floors: [8.49, 11.14], depth: 1.6, rail: 'glass' },
      { on: [[1585.04, -1996.22], [1590.04, -2002.22]], s0: 0.5, s1: 7.25, floors: [8.49, 11.14], depth: 1.6, rail: 'glass' },
      { on: [[1585.04, -1996.22], [1590.04, -2002.22]], s0: 0.5, s1: 3.25, floors: [13.79], depth: 1.6, rail: 'glass' },
      { on: [[1558.84, -2000.82], [1566.64, -1994.42]], s0: 0.5, s1: 9.5, floors: [8.49, 11.14, 13.79], depth: 1.6, rail: 'glass' },
      { on: [[1567.04, -2011.22], [1558.84, -2000.82]], s0: 0.5, s1: 12.5, floors: [8.49, 11.14, 13.79], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[1567.04, -2011.22], [1558.84, -2000.82]], s: 6.62, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house under a long saddle roof (ridge 22.1; batch 7 of 11/1758/1026) and its annex that OpenStreetMap draws apart
    // (w1526304469), below the Stillistrasse's bend. Mapillary's views of 2021 from the road above show dark timber walls
    // and dark roofs (fairly sure): dark logs over a white foot.
    id: 'w1526304470', name: 'the dark house by the Stillistrasse',
    exclude: [{ x: 1600, z: -1845, r: 3 }],
    floor: 10.36, storey: 2.65, base: 9.31, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w1526304469'],
    timber: { from: 13.01, colour: C.logs },
    parts: [
      { ring: [[1590.13, -1858], [1591.73, -1858.4], [1593.13, -1858.2], [1595.73, -1860], [1600.53, -1858.6], [1607.33, -1859.4], [1609.53, -1847], [1605.73, -1845.6], [1605.33, -1844.2], [1607.53, -1832.8], [1602.93, -1832.2], [1601.53, -1830.8], [1599.53, -1831.6], [1597.93, -1831.2], [1594.73, -1832.2]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1607.74, 18.41, -1860.12, 1601.14, 20.49, -1859.11, 1607.75, 18.41, -1860.03],
        [1610.24, 18.41, -1846.6, 1607.75, 18.41, -1860.03, 1605.88, 19.84, -1845],
        [1607.75, 18.41, -1860.03, 1601.14, 20.49, -1859.11, 1605.88, 19.84, -1845],
        [1601.14, 20.49, -1859.11, 1595.75, 22.06, -1860.6, 1605.88, 19.84, -1845],
        [1608.17, 19.85, -1832.38, 1607.77, 19.85, -1834.6, 1602.97, 21.5, -1831.55],
        [1607.77, 19.85, -1834.6, 1606.95, 19.84, -1839.1, 1602.97, 21.5, -1831.55],
        [1606.95, 19.84, -1839.1, 1606.46, 19.84, -1841.84, 1602.97, 21.5, -1831.55],
        [1602.97, 21.5, -1831.55, 1606.46, 19.84, -1841.84, 1601.4, 22.06, -1830.1],
        [1606.46, 19.84, -1841.84, 1605.88, 19.84, -1845, 1601.4, 22.06, -1830.1],
        [1605.88, 19.84, -1845, 1595.75, 22.06, -1860.6, 1601.4, 22.06, -1830.1],
        [1601.4, 22.06, -1830.1, 1595.75, 22.06, -1860.6, 1599.32, 21.5, -1830.96],
        [1595.75, 22.06, -1860.6, 1593.15, 21.21, -1858.94, 1599.32, 21.5, -1830.96],
        [1598.97, 21.3, -1829.17, 1598.77, 21.3, -1830.42, 1598.42, 21.13, -1829.07],
        [1598.42, 21.13, -1829.07, 1598.77, 21.3, -1830.42, 1597.84, 21.05, -1830.74],
        [1598.77, 21.3, -1830.42, 1598.7, 21.31, -1830.87, 1597.84, 21.05, -1830.74],
        [1597.84, 21.05, -1830.74, 1598.7, 21.31, -1830.87, 1594.28, 20.05, -1831.73],
        [1598.7, 21.31, -1830.87, 1599.32, 21.5, -1830.96, 1594.28, 20.05, -1831.73],
        [1599.32, 21.5, -1830.96, 1593.15, 21.21, -1858.94, 1594.28, 20.05, -1831.73],
        [1593.15, 21.21, -1858.94, 1593.02, 21.17, -1858.86, 1594.28, 20.05, -1831.73],
        [1589.33, 20.05, -1858.44, 1594.28, 20.05, -1831.73, 1592.95, 21.16, -1859.12],
        [1594.28, 20.05, -1831.73, 1593.02, 21.17, -1858.86, 1592.95, 21.16, -1859.12]
      ]
    }],
    outline: [[1590.13, -1858], [1591.73, -1858.4], [1593.13, -1858.2], [1595.73, -1860], [1600.53, -1858.6], [1607.33, -1859.4], [1609.53, -1847], [1605.73, -1845.6], [1605.33, -1844.2], [1607.53, -1832.8], [1602.93, -1832.2], [1601.53, -1830.8], [1599.53, -1831.6], [1597.93, -1831.2], [1594.73, -1832.2]],
    doors: [
      { on: [[1590.13, -1858], [1594.73, -1832.2]], s: 13.1, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1596.84, -1849.76, 22.96]]
  },
  {
    // A stable of about 1900 (Stillistrasse 2.1) under a saddle roof (ridge 24.0; batch 12 of 11/1758/1026). Mapillary's
    // views of 2021 from the road above show its dark roof, and the web's photographs of the house Zur Stilli its dark log
    // walls beside it (fairly sure): a stone foot, dark boards and hay doors.
    id: 'w127047406', name: 'the stable at Stillistrasse 2',
    exclude: [{ x: 1601.4, z: -1867.3, r: 3 }],
    floor: 9.83, storey: 3.18, base: 8.78, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 13.01, colour: C.barn },
    winUpTo: 13.01,
    parts: [
      { ring: [[1593.02, -1858.86], [1591.41, -1869.4], [1593.5, -1869.72], [1592.96, -1873.21], [1609.22, -1875.7], [1611.52, -1860.7], [1601.14, -1859.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1602.02, 19.7, -1858.86, 1610.63, 23.98, -1866.5, 1601.14, 19.95, -1859.11],
        [1601.14, 19.95, -1859.11, 1610.63, 23.98, -1866.5, 1595.75, 21.53, -1860.6],
        [1610.63, 23.98, -1866.5, 1592.28, 23.98, -1863.7, 1595.75, 21.53, -1860.6],
        [1595.75, 21.53, -1860.6, 1592.28, 23.98, -1863.7, 1593.15, 20.67, -1858.94],
        [1593.12, 19.97, -1857.9, 1592.99, 20.61, -1858.84, 1592.18, 19.97, -1857.76],
        [1592.18, 19.97, -1857.76, 1592.99, 20.61, -1858.84, 1591.3, 23.98, -1863.55],
        [1592.99, 20.61, -1858.84, 1593.02, 20.63, -1858.86, 1591.3, 23.98, -1863.55],
        [1593.02, 20.63, -1858.86, 1593.15, 20.67, -1858.94, 1591.3, 23.98, -1863.55],
        [1593.15, 20.67, -1858.94, 1592.28, 23.98, -1863.7, 1591.3, 23.98, -1863.55],
        [1591.3, 23.98, -1863.55, 1592.28, 23.98, -1863.7, 1590.27, 20.89, -1870.23],
        [1590.27, 20.89, -1870.23, 1592.28, 23.98, -1863.7, 1592.36, 20.89, -1870.55],
        [1592.28, 23.98, -1863.7, 1610.63, 23.98, -1866.5, 1592.36, 20.89, -1870.55],
        [1591.82, 19.27, -1874.05, 1592.36, 20.89, -1870.55, 1610.06, 19.27, -1876.84],
        [1592.36, 20.89, -1870.55, 1610.63, 23.98, -1866.5, 1610.06, 19.27, -1876.84],
        [1610.06, 19.27, -1876.84, 1610.63, 23.98, -1866.5, 1611.62, 23.98, -1866.65],
        [1611.62, 23.98, -1866.65, 1610.63, 23.98, -1866.5, 1612.66, 19.27, -1859.86],
        [1610.63, 23.98, -1866.5, 1602.02, 19.7, -1858.86, 1612.66, 19.27, -1859.86],
        [1602.02, 19.7, -1858.86, 1602.12, 19.27, -1858.25, 1612.66, 19.27, -1859.86]
      ]
    }],
    outline: [[1593.02, -1858.86], [1591.41, -1869.4], [1593.5, -1869.72], [1592.96, -1873.21], [1609.22, -1875.7], [1611.52, -1860.7], [1601.14, -1859.11]],
    doors: [
      { on: [[1591.41, -1869.4], [1593.02, -1858.86]], s: 5.33, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1609.22, -1875.7], [1592.96, -1873.21]], s: 8.22, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house Zur Stilli of 1910 (Stillistrasse 2, three storeys) under saddle roofs (ridges 24.8 and 24.5; batches 10
    // and 6 of 11/1758/1026), one outline under both. A web search for the name found photographs of it (sure: its name
    // painted on the front, the dark log stable beside it): white render, green shutters, a carved balcony, dark eaves.
    id: 'w127047407', name: 'the house Zur Stilli at Stillistrasse 2',
    exclude: [{ x: 1607.1, z: -1827.1, r: 3 }, { x: 1616.2, z: -1827.8, r: 3 }],
    floor: 11.14, storey: 2.65, base: 10.09, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1598.35, -1830.82], [1601.55, -1829.62], [1602.35, -1830.02], [1604.35, -1832.22], [1619.15, -1834.62], [1621.15, -1822.22], [1611.75, -1820.62], [1610.75, -1820.62], [1610.55, -1821.82], [1609.75, -1822.02], [1599.95, -1820.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1615.46, 22.29, -1833.54, 1615.3, 21.81, -1834.53, 1611.62, 22.29, -1832.93],
        [1615.3, 21.81, -1834.53, 1604.31, 21.81, -1832.77, 1611.62, 22.29, -1832.93],
        [1611.62, 22.29, -1832.93, 1604.31, 21.81, -1832.77, 1611.88, 23.08, -1831.29],
        [1604.31, 21.81, -1832.77, 1602.97, 22.29, -1831.55, 1611.88, 23.08, -1831.29],
        [1602.97, 22.29, -1831.55, 1601.4, 22.85, -1830.1, 1611.88, 23.08, -1831.29],
        [1601.4, 22.85, -1830.1, 1599.51, 24.76, -1825.76, 1611.88, 23.08, -1831.29],
        [1599.51, 24.76, -1825.76, 1615.29, 24.76, -1828.28, 1611.88, 23.08, -1831.29],
        [1611.88, 23.08, -1831.29, 1615.29, 24.76, -1828.28, 1615.72, 23.08, -1831.91],
        [1615.72, 23.08, -1831.91, 1615.29, 24.76, -1828.28, 1616.28, 24.76, -1828.44],
        [1616.28, 24.76, -1828.44, 1615.29, 24.76, -1828.28, 1616.39, 24.5, -1827.71],
        [1616.39, 24.5, -1827.71, 1615.29, 24.76, -1828.28, 1615.41, 24.5, -1827.55],
        [1615.41, 24.5, -1827.55, 1615.29, 24.76, -1828.28, 1612.56, 24.5, -1827.09],
        [1615.29, 24.76, -1828.28, 1599.51, 24.76, -1825.76, 1612.56, 24.5, -1827.09],
        [1613.46, 22.45, -1821.41, 1612.56, 24.5, -1827.09, 1612.48, 22.45, -1821.25],
        [1612.63, 22.09, -1820.26, 1612.48, 22.45, -1821.25, 1610.29, 22.09, -1819.89],
        [1610.29, 22.09, -1819.89, 1612.48, 22.45, -1821.25, 1610.06, 22.63, -1821.37],
        [1612.48, 22.45, -1821.25, 1612.56, 24.5, -1827.09, 1610.06, 22.63, -1821.37],
        [1612.56, 24.5, -1827.09, 1599.51, 24.76, -1825.76, 1610.06, 22.63, -1821.37],
        [1610.06, 22.63, -1821.37, 1599.51, 24.76, -1825.76, 1599.45, 22.67, -1819.81],
        [1599.45, 22.67, -1819.81, 1599.51, 24.76, -1825.76, 1598.52, 24.76, -1825.61],
        [1597.55, 21.81, -1831.7, 1598.52, 24.76, -1825.61, 1599.32, 22.29, -1830.96],
        [1598.52, 24.76, -1825.61, 1599.51, 24.76, -1825.76, 1599.32, 22.29, -1830.96],
        [1599.51, 24.76, -1825.76, 1601.4, 22.85, -1830.1, 1599.32, 22.29, -1830.96],
        [1615.41, 24.52, -1827.55, 1616.39, 24.52, -1827.71, 1614.81, 23.25, -1831.31],
        [1614.74, 23.1, -1831.75, 1614.81, 23.25, -1831.31, 1615.72, 23.1, -1831.91],
        [1614.81, 23.25, -1831.31, 1616.39, 24.52, -1827.71, 1615.72, 23.1, -1831.91],
        [1616.39, 24.52, -1827.71, 1619.76, 24.52, -1828.24, 1615.72, 23.1, -1831.91],
        [1610.9, 23.1, -1831.14, 1611.88, 23.1, -1831.29, 1610.48, 22.21, -1833.76],
        [1611.88, 23.1, -1831.29, 1615.72, 23.1, -1831.91, 1610.48, 22.21, -1833.76],
        [1610.48, 22.21, -1833.76, 1615.72, 23.1, -1831.91, 1619.66, 22.21, -1835.22],
        [1615.72, 23.1, -1831.91, 1619.76, 24.52, -1828.24, 1619.66, 22.21, -1835.22],
        [1619.66, 22.21, -1835.22, 1619.76, 24.52, -1828.24, 1620.75, 24.52, -1828.4],
        [1620.75, 24.52, -1828.4, 1619.76, 24.52, -1828.24, 1621.82, 22.12, -1821.73],
        [1621.82, 22.12, -1821.73, 1619.76, 24.52, -1828.24, 1617.46, 22.12, -1821.03],
        [1619.76, 24.52, -1828.24, 1616.39, 24.52, -1827.71, 1617.46, 22.12, -1821.03],
        [1616.39, 24.52, -1827.71, 1615.41, 24.52, -1827.55, 1617.46, 22.12, -1821.03],
        [1612.48, 22.47, -1821.25, 1612.63, 22.11, -1820.26, 1613.46, 22.47, -1821.41],
        [1612.63, 22.11, -1820.26, 1617.46, 22.12, -1821.03, 1613.46, 22.47, -1821.41],
        [1617.46, 22.12, -1821.03, 1615.41, 24.52, -1827.55, 1613.46, 22.47, -1821.41],
        [1615.41, 24.52, -1827.55, 1612.56, 24.52, -1827.09, 1613.46, 22.47, -1821.41]
      ]
    }],
    steps: [
      [1602.97, 22.29, -1831.55, 1611.62, 22.29, -1832.93, 1608.17, 20.64, -1832.38],
      [1615.41, 24.5, -1827.55, 1614.81, 23.23, -1831.31, 1615.32, 24.69, -1828.09],
      [1615.32, 24.69, -1828.09, 1614.81, 23.23, -1831.31, 1615.29, 24.76, -1828.28],
      [1614.81, 23.23, -1831.31, 1614.74, 23.08, -1831.75, 1615.29, 24.76, -1828.28]
    ],
    outline: [[1598.35, -1830.82], [1601.55, -1829.62], [1602.35, -1830.02], [1604.35, -1832.22], [1619.15, -1834.62], [1621.15, -1822.22], [1611.75, -1820.62], [1610.75, -1820.62], [1610.55, -1821.82], [1609.75, -1822.02], [1599.95, -1820.42]],
    balconies: [
      { on: [[1599.95, -1820.42], [1609.75, -1822.02]], s0: 0.5, s1: 9.25, floors: [13.79, 16.44, 19.09], depth: 1.2, rail: 'carved' },
      { on: [[1611.75, -1820.62], [1621.15, -1822.22]], s0: 0.5, s1: 9, floors: [13.79, 16.44, 19.09], depth: 1.2, rail: 'carved' },
      { on: [[1598.35, -1830.82], [1599.95, -1820.42]], s0: 0.5, s1: 10, floors: [13.79, 16.44, 19.09], depth: 1.2, rail: 'carved' },
      { on: [[1598.35, -1830.82], [1599.95, -1820.42]], s0: 4.25, s1: 6.75, floors: [21.74], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[1599.95, -1820.42], [1609.75, -1822.02]], s: 4.96, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1609.92, -1828.34, 25.66]]
  },
  {
    // A row of garages that OpenStreetMap does not have, under a flat roof of 9.1 (batch 2 of 11/1756/1026), between the
    // houses at Flüelastrasse 7 and Bahnhofstrasse 10: light grey render, garage doors and a row of small windows,
    // guessed.
    id: null, name: 'the garages by the Flüelastrasse',
    exclude: [{ x: 1253.6, z: -1894.7, r: 3 }],
    floor: 3.68, storey: 2.65, base: 2.63, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.3, plinth: 0.35,
    winUpTo: 6.33,
    parts: [
      { ring: [[1249.68, -1901.88], [1250.25, -1883.58], [1257.6, -1884.35], [1256.94, -1905.79]], top: 9.09 }
    ],
    roofs: [],
    outline: [[1249.68, -1901.88], [1250.25, -1883.58], [1257.6, -1884.35], [1256.94, -1905.79]],
    doors: [
      { on: [[1257.6, -1884.35], [1256.94, -1905.79]], s: 10.73, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[1257.6, -1884.35], [1256.94, -1905.79]], s: 10.73, w: 3, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A small shed that OpenStreetMap does not have, under a saddle roof (ridge 12.9; batch 8 of 11/1757/1026), north of
    // the houses at Flüelastrasse 19: a stone foot under boards, guessed.
    id: null, name: 'the shed by the houses at Flüelastrasse 19',
    exclude: [{ x: 1389.7, z: -1878.6, r: 3 }],
    floor: 6.26, storey: 2.65, base: 5.21, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 8.91, colour: C.barn },
    winUpTo: 8.91,
    parts: [
      { ring: [[1392.78, -1879.46], [1389.41, -1881.72], [1386.67, -1877.63], [1390.03, -1875.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1385.97, 11.45, -1877.49, 1387.98, 12.86, -1879.59, 1387.57, 12.86, -1879.87],
        [1387.57, 12.86, -1879.87, 1387.98, 12.86, -1879.59, 1389.28, 11.45, -1882.41],
        [1389.28, 11.45, -1882.41, 1387.98, 12.86, -1879.59, 1393.47, 11.45, -1879.6],
        [1387.98, 12.86, -1879.59, 1391.35, 12.86, -1877.33, 1393.47, 11.45, -1879.6],
        [1393.47, 11.45, -1879.6, 1391.35, 12.86, -1877.33, 1391.76, 12.86, -1877.06],
        [1391.76, 12.86, -1877.06, 1391.35, 12.86, -1877.33, 1390.17, 11.45, -1874.68],
        [1391.35, 12.86, -1877.33, 1387.98, 12.86, -1879.59, 1390.17, 11.45, -1874.68],
        [1387.98, 12.86, -1879.59, 1385.97, 11.45, -1877.49, 1390.17, 11.45, -1874.68]
      ]
    }],
    outline: [[1392.78, -1879.46], [1389.41, -1881.72], [1386.67, -1877.63], [1390.03, -1875.37]],
    doors: [
      { on: [[1386.67, -1877.63], [1390.03, -1875.37]], s: 2.02, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small shed under a saddle roof (ridge 11.0; batch 8 of 11/1756/1027) between the Seewiesen houses: a stone foot
    // under boards, guessed.
    id: 'w1527419591', name: 'the shed by Seewiesenstrasse 5',
    exclude: [{ x: 1262, z: -1971.4, r: 3 }],
    floor: 4.72, storey: 2.65, base: 3.67, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 7.37, colour: C.barn },
    winUpTo: 7.37,
    parts: [
      { ring: [[1262.4, -1967.93], [1265.12, -1972.69], [1261.57, -1974.72], [1258.85, -1969.96]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1258.75, 10.97, -1971.31, 1259.4, 10.97, -1970.94, 1261.29, 9.61, -1975.75],
        [1261.29, 9.61, -1975.75, 1259.4, 10.97, -1970.94, 1266.14, 9.61, -1972.97],
        [1259.4, 10.97, -1970.94, 1262.96, 10.97, -1968.9, 1266.14, 9.61, -1972.97],
        [1266.14, 9.61, -1972.97, 1262.96, 10.97, -1968.9, 1263.61, 10.97, -1968.53],
        [1263.61, 10.97, -1968.53, 1262.96, 10.97, -1968.9, 1262.68, 9.9, -1966.91],
        [1262.96, 10.97, -1968.9, 1259.4, 10.97, -1970.94, 1262.68, 9.9, -1966.91],
        [1262.68, 9.9, -1966.91, 1259.4, 10.97, -1970.94, 1257.82, 9.9, -1969.68],
        [1259.4, 10.97, -1970.94, 1258.75, 10.97, -1971.31, 1257.82, 9.9, -1969.68]
      ]
    }],
    outline: [[1262.4, -1967.93], [1265.12, -1972.69], [1261.57, -1974.72], [1258.85, -1969.96]],
    doors: [
      { on: [[1261.57, -1974.72], [1258.85, -1969.96]], s: 2.74, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // Two garages under one flat roof of 8.4 (batch 6 of 11/1755/1025) for the two footprints OpenStreetMap draws
    // (w1527419582, w127047392): grey concrete, garage doors, a row of small windows, guessed.
    id: 'w1527419582', name: 'the garages by Seehornstrasse 4',
    exclude: [{ x: 1203, z: -1781.6, r: 3 }],
    floor: 3.05, storey: 2.65, base: 2, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.3, plinth: 0.35,
    also: ['w127047392'],
    winUpTo: 5.7,
    parts: [
      { ring: [[1199.01, -1781.7], [1200.28, -1781.65], [1200.03, -1775.98], [1206.65, -1775.69], [1206.9, -1781.43], [1205.48, -1781.49], [1205.73, -1787.25], [1199.26, -1787.53]], top: 8.44 }
    ],
    roofs: [],
    outline: [[1199.01, -1781.7], [1200.28, -1781.65], [1200.03, -1775.98], [1206.65, -1775.69], [1206.9, -1781.43], [1205.48, -1781.49], [1205.73, -1787.25], [1199.26, -1787.53]],
    doors: [
      { on: [[1200.03, -1775.98], [1206.65, -1775.69]], s: 3.31, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[1200.03, -1775.98], [1206.65, -1775.69]], s: 3.31, w: 3, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A small house under a saddle roof (ridge 16.5; batch 7 of 11/1758/1027) east of the flats at Stillistrasse 8. No
    // photograph: white render, dark logs on its top storey and gables, brown shutters, guessed.
    id: 'w127047381', name: 'the small house by Stillistrasse 8',
    exclude: [{ x: 1594.4, z: -1986.1, r: 3 }],
    floor: 6.47, storey: 3.3, base: 5.42, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 9.77, colour: C.logs },
    parts: [
      { ring: [[1601.91, -1987.51], [1596.24, -1993.5], [1586.75, -1984.53], [1592.41, -1978.54]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1599.9, 16.5, -1991.09, 1599.17, 16.5, -1990.4, 1603.32, 13.22, -1987.47],
        [1599.17, 16.5, -1990.4, 1589.68, 16.5, -1981.43, 1603.32, 13.22, -1987.47],
        [1603.32, 13.22, -1987.47, 1589.68, 16.5, -1981.43, 1592.37, 13.22, -1977.13],
        [1592.37, 13.22, -1977.13, 1589.68, 16.5, -1981.43, 1588.95, 16.5, -1980.75],
        [1588.95, 16.5, -1980.75, 1589.68, 16.5, -1981.43, 1585.34, 13.53, -1984.57],
        [1585.34, 13.53, -1984.57, 1589.68, 16.5, -1981.43, 1596.29, 13.53, -1994.92],
        [1589.68, 16.5, -1981.43, 1599.17, 16.5, -1990.4, 1596.29, 13.53, -1994.92],
        [1599.17, 16.5, -1990.4, 1599.9, 16.5, -1991.09, 1596.29, 13.53, -1994.92]
      ]
    }],
    outline: [[1601.91, -1987.51], [1596.24, -1993.5], [1586.75, -1984.53], [1592.41, -1978.54]],
    doors: [
      { on: [[1586.75, -1984.53], [1592.41, -1978.54]], s: 4.12, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1595.45, -1988.13, 17.4]]
  },
  {
    // A flat-roofed annex of two storeys (11.5; batch 4 of 11/1756/1027, w1527419590) beside the house the Dorf module
    // builds at the Flüelastrasse: light grey render, a garage door and a row of windows, guessed.
    id: 'w1527419590', name: 'the annex by the Flüelastrasse',
    exclude: [{ x: 1357.6, z: -1924.6, r: 3 }],
    floor: 5.12, storey: 3.05, base: 4.07, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1.3, plinth: 0.35,
    winUpTo: 8.17,
    parts: [
      { ring: [[1363.43, -1922.75], [1363.57, -1930.31], [1351.67, -1925.37], [1351.6, -1920], [1357.38, -1919.89], [1357.43, -1922.85]], top: 11.52 }
    ],
    roofs: [],
    outline: [[1363.43, -1922.75], [1363.57, -1930.31], [1351.67, -1925.37], [1351.6, -1920], [1357.38, -1919.89], [1357.43, -1922.85]],
    doors: [
      { on: [[1363.43, -1922.75], [1363.57, -1930.31]], s: 3.78, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[1363.43, -1922.75], [1363.57, -1930.31]], s: 3.78, w: 3, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  }
];
lowerHouses('seewiesenstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
 * OpenStreetMap does not have (js/rossweidstrasse.js gives it colliders of its own)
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
  // (the Nino Unold garage from the Flüelastrasse's crossing in the north-east, where Mapillary's car stood in 2025)
  ninoUnold: [1098, 4.3, -1789, 1060, 10, -1755],
  // (the row of five on the Pischastrasse from the lane south-west of it)
  pischastrasse: [1236, 4.6, -1742, 1290, 13.3, -1762],
  // (the block In den Seewiesen from the Bahnhofstrasse in the south-west)
  seewiesen: [1121, 4.8, -1877, 1176, 10.4, -1908],
  // (the houses at Flüelastrasse 19 from the Flüelastrasse in the south)
  flueelastrasse19: [1363, 7.8, -1832, 1382, 13.8, -1901],
  // (the Seewiesen holiday houses from the Seewiesenstrasse)
  seewiesenstrasse: [1262, 5.5, -1927, 1255, 12.6, -1975],
  // (the Stillistrasse's old houses from the road above in the east)
  stillistrasse: [1645, 18.8, -1834, 1610, 19.6, -1828]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
