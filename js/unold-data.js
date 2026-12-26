import { onWall, wallFrame } from './spital-data.js';

// js/unold-data.js
// The Nino Unold garage and its flats, Flüelastrasse 2 and 2b in Davos Dorf (js/unold.js draws it). Pure data, no three.js.
//
// The two blocks' roofs and the workshop's outline are swissBUILDINGS3D's (its one batch 11/1755/1025/7), at the heights
// measured in the surface model; the canopies, the terrace, the charging bays, the chargers and the pylon are read off
// swisstopo's aerial picture (20 px a metre). The look: Mapillary's street views of 2014 to 2025 from the level crossing and
// the Flüelastrasse, and two pictures from a drone on goingelectric.de (the charging stations' page). Seen in them: the
// fronts to the streets, the loggias at the corner, both gables, the balconies at the north-east end, the canopy and its
// names, the terrace, the roofs. Guessed: the walls towards the stream, the workshop's gates.
//
// A ring's points run so that wallFrame() of each edge faces out: seen from outside, from left to right.
export { onWall, wallFrame };

/** Where two walls meet, moved out by `o` */
export function corner(F, G, o) {
  const p = onWall(F, 0, o), q = onWall(G, 0, o), d = F.u[0] * G.u[1] - F.u[1] * G.u[0];
  if (Math.abs(d) < 1e-6) return q;
  const t = ((q[0] - p[0]) * G.u[1] - (q[1] - p[1]) * G.u[0]) / d;
  return [p[0] + F.u[0] * t, p[1] + F.u[1] * t];
}
/** A ring moved in by `d` */
export const inset = (ring, d) => ring.map((p, i) => corner(wallFrame(ring[(i + ring.length - 1) % ring.length], p), wallFrame(p, ring[(i + 1) % ring.length]), -d));

const small = (...s) => s.map((x) => [x, 'small']), big = (...s) => s.map((x) => [x, 'big']);
const FLOORS = [5.95, 8.8, 11.65];
export const UNOLD = {
  eaves: 0.75,
  blocks: [
    { // the southern one, between the crossing and the workshop
      ring: [[1047.36, -1756.63], [1044.54, -1751.87], [1041.65, -1747], [1037.75, -1734], [1045.35, -1729.98], [1051.15, -1740.12], [1052.72, -1739.34], [1055.8, -1745.87], [1058.61, -1747.92], [1053.36, -1758.85]],
      top: 14.91, storey: 2.85, floors: FLOORS, low: 1.2, back: 1.2,
      walls: [
        { wins: [...small(1.2), ...big(3.3)], low: [[1.4, 3.7, 1.2, 0.7], [3.6, 3.7, 1.2, 0.7]] }, {}, // (the glazed gable)
        { wins: [...big(1.4), ...small(3.7, 5.9), ...big(8)], low: [[1.4, 4.4, 0.8, 0.8], [3.7, 4.4, 0.8, 0.8], [5.9, 4.4, 0.8, 0.8]] },
        { wins: big(6.1) }, { wins: [...big(1.8, 9.3), ...small(5.4)] }, {}, { wins: big(3.6) }, {}, { wins: [...small(2.4), ...big(5.4, 8.8)] }, { wins: small(1.8, 4.2) }
      ],
      dormer: { wall: 1, s0: 0.2, s1: 5.45, rise: 2.05, deep: 4.7, half: 1.15 }
    },
    { // the northern one, over the showroom, its corner to the Flüelastrasse
      ring: [[1087.73, -1773.58], [1085.35, -1775.57], [1083.32, -1774.46], [1081.03, -1775.63], [1080.29, -1773.45], [1069.58, -1769.11], [1067.29, -1770.28], [1066.36, -1767.98], [1062.59, -1766.3], [1067.22, -1754.85], [1087.77, -1770.83]],
      top: 14.84, storey: 2.85, floors: FLOORS, low: 5.7, back: 5.95,
      walls: [
        { foot: 1.4, wins: small(1.5) }, { foot: 1.4 }, { red: 2 }, { red: 1 }, { wins: small(1.6, 9.9) }, { red: 2 }, { red: 1 }, { wins: small(2) },
        { wins: big(3) }, { foot: 0.6, wins: [...big(2.2, 9.4, 12.6, 20, 23.4)] }, { foot: 1.4 }
      ],
      dormer: { wall: 4, s0: 5.3, s1: 9.4, rise: 2.1, deep: 4.6, half: 1.15 }
    }
  ],
  loggia: { wall: 2, from: 9.3, to: 4.4 },
  balconies: [{ block: 1, wall: 10, s0: 0.15, s1: 2.6, out: 1.55, cut: 0.5 }, { block: 1, wall: 8, s0: 6.6, s1: 10.8, out: 1.5 }, { block: 1, wall: 9, s0: 4, s1: 7.6, out: 1.4 }, { block: 1, wall: 9, s0: 14.6, s1: 18.2, out: 1.4 }],
  awning: { wall: 8, s0: 1.6, s1: 4.6 },
  hall: {
    top: 6.6, under: 5.85,
    roof: [[1084, -1776.95], [1051.63, -1763.62], [1048.06, -1756.89], [1052.8, -1757.6], [1056.6, -1746], [1060.46, -1749.06], [1067.22, -1754.85], [1084.6, -1772.4], [1085.3, -1774.75]], inside: [2, 3, 4, 5, 6, 7],
    // (the shop's front from the north-east corner to the southern block)
    front: [[1085.2, -1774.7], [1062, -1765.15], [1055, -1761.4], [1051, -1757.4]],
    glass: [[[0.5, 10.4], [12.4, 15.2], [16, 24.4]], [[0.4, 4.6]], []], doors: [[], [[4.9, 7.7]], []], dark: [[[10.9, 11.9]], [], [[2.9, 4.9]]], plates: [[], [], [[0.8, 1.9], [0.8, 1.5]]],
    posts: [[1073.8, -1771.6], [1064.2, -1767.6], [1053.3, -1761.7]],
    back: [[1053.6, -1741.21], [1060.46, -1749.06], [1067.22, -1754.85]]
  },
  terrace: { top: 4, ring: [[1037.95, -1745.3], [1033.05, -1731.95], [1036, -1730.9], [1046.6, -1728], [1046, -1734], [1042.6, -1746.6]], edge: [[1037.95, -1745.3], [1033.05, -1731.95]] },
  boxes: [
    { ring: [[1040.14, -1752.2], [1037.32, -1745.7], [1042.3, -1743.5], [1045.2, -1750]], top: 5 }, // the garages under the terrace's end
    { ring: [[1031.8, -1725.65], [1044.7, -1721.76], [1047.42, -1725.96], [1045.4, -1728.4], [1034, -1731.65]], top: 5.9, gates: [{ wall: 4, s0: 0.4, s1: 5.6, h: 2.9, glass: true }] },
    { ring: [[1028.86, -1726.54], [1021.31, -1701.47], [1034.29, -1697.36], [1037.32, -1706.2], [1044.7, -1721.76]], top: 6.9, parapet: 0.2,
      gates: [{ wall: 0, s0: 1.4, s1: 7.2, h: 3.1, glass: true, w: 1.95 }, { wall: 0, s0: 9, s1: 12.6, h: 3.4 }, { wall: 0, s0: 13.8, s1: 17.4, h: 3.4 }, { wall: 0, s0: 18.6, s1: 22.2, h: 3.4 }], wins: [{ wall: 3, from: 2.5, to: 15, step: 3.4, y: 4.4, w: 1.6, h: 1 }] },
    { ring: [[1051.35, -1738.63], [1045.4, -1728.4], [1047.42, -1725.96], [1051.65, -1733.27], [1054.79, -1736.34]], top: 6.9, parapet: 0.2 }
  ],
  porch: { top: 6.35, under: 5.7, ring: [[1030.58, -1732.66], [1028.86, -1726.54], [1046.9, -1721.2], [1048.2, -1724.8], [1045.8, -1728.2]], posts: [[1031, -1731.9]] },
  signs: [
    { on: [[1084, -1776.95], [1051.63, -1763.62]], s: 27, w: 5.6, h: 0.8, y: 6.05, key: 'name' }, { on: [[1084, -1776.95], [1051.63, -1763.62]], s: 33.2, w: 1.25, h: 0.98, y: 6.05, key: 'mini' },
    { on: [[1051.63, -1763.62], [1048.06, -1756.89]], s: 3.4, w: 1, h: 1, y: 6.05, key: 'round' }, { on: [[1030.58, -1732.66], [1028.86, -1726.54]], s: 0.2, w: 5.4, h: 0.77, y: 5.75, key: 'name' }
  ],
  pylon: { at: [1091.8, -1779.3], yaw: 2.2 },
  flags: [[1095, -1768.6], [1096.5, -1770], [1098, -1771.4], [1099.4, -1772.8]],
  chargers: [[1059.3, -1786], [1063.5, -1790]],
  bays: [
    { colour: 'blue', ring: [[1058.3, -1783.2], [1066.2, -1791.7], [1070, -1783.8], [1064.7, -1781.3], [1060.8, -1777.7]], lines: [[[1064.2, -1789.2], [1067.3, -1782.8]], [[1062.3, -1786.7], [1064.7, -1781.7]], [[1060.4, -1784.8], [1062.7, -1779.8]]] },
    { colour: 'ev', ring: [[1033.8, -1746.5], [1037.7, -1745.4], [1034.3, -1732.4], [1030.5, -1733]], lines: [[[1032.8, -1742], [1036.1, -1741]], [[1031.6, -1737.4], [1034.4, -1736.6]]] }
  ],
  // (the asphalt under the canopy, out to the street)
  forecourt: [[1085.2, -1778.3], [1050.5, -1764.7], [1046.6, -1757.2], [1047.6, -1755.6], [1051, -1757.4], [1055, -1761.4], [1062, -1765.15], [1085.4, -1774.6]],
  // the ground the building stands on: what stops the player (js/seewiesenstrasse-data.js); under the canopies one walks
  outline: [[1086.95, -1773.25], [1085.2, -1774.7], [1062, -1765.15], [1055, -1761.4], [1051, -1757.4], [1047.9, -1756], [1045.1, -1751.4], [1043.73, -1750.51], [1040.14, -1752.2], [1037.32, -1745.7], [1038, -1745.43], [1033.05, -1731.95], [1034, -1731.65], [1031.8, -1725.65], [1028.86, -1726.54], [1021.31, -1701.47], [1034.29, -1697.36], [1037.32, -1706.2], [1044.7, -1721.76], [1047.42, -1725.96], [1051.65, -1733.27], [1054.79, -1736.34], [1052.2, -1739.6], [1053.6, -1741.21], [1060.46, -1749.06], [1067.22, -1754.85], [1087.02, -1770.8]]
};
