// The apartment houses along the Flüelastrasse east of Davos Dorf, from the Seehof's roundabout to the Flüela road
// (js/flueelastrasse.js): eight houses the streamed tiles drew as white boxes with the same grid of windows, each now
// with its own render, windows, balconies and roof. The SLF's head office among them (js/slf.js) is not one of them.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tiles 11/1755–1757/1025–1026): the walls' outlines at the ground and the roofs' outlines
// and heights below are its volumes (the flat roofs' outlines reach a metre past the walls: the eaves), heights in the
// world frame (y = m a.s.l. − 1558, js/davos-frame.js). The pitched roofs are its roof triangles. The street runs
// east-north-east here; the houses on its north side (smaller z) turn their south fronts with the balconies to it, those
// on its south side their north ends or fronts. The look after Mapillary's street photographs (2014–2026, CC BY-SA):
//   fl-a  w1420409722  the new block (2025–26) west of the Flüelabach houses: scaffolded in the summer of 2025 (from the
//                      east), its twin w1420409721 finished beside it in 2026 (from the west): grey-beige render, tall
//                      windows in dark frames, glass balustrades. The survey still holds the three older houses that
//                      stood here (batches 7, 5, 2): left out, the new block stands on OpenStreetMap's outline.
//   fl-b  w127047387   the long house south of the street, its north end to it: pale grey cladding, small windows in
//                      white frames, the glazed winter gardens stacked at the north-west corner (from the west, 2014 and
//                      2016; from the east, 2025)
//   fl-c  w117138628   "Am Flüelabach": the south front from the street (2014): loggias in the middle under white
//                      parapets, wide windows to the sides, the name on the east side; the north side ochre over a grey
//                      basement (2019); ochre bands from the east (2025)
//   fl-d  w127047379   white, the deep dark brown eaves, timber balconies on the south (from the west, 2016; from the
//                      east, 2025)
//   fl-e  w117138597   pale grey-white, balconies with closed parapets and geraniums along its south front, the dark
//                      eaves (from the east, 2025; from the south-west, 2026)
//   fl-f  w127047359   the twin of fl-d in cream, timber balconies (from the west, 2014 and 2016; the two "north-east"
//                      photographs of its sheet show the SLF's street wing, not this house)
//   fl-g  w117138672   the chalet at the Flüela road: white render, timber balconies on its south gable, a dark roof
//                      with timber soffits (from the south, 2014; from the south-east, 2021)
//   fl-h  w117138711   the house beside it: white, shutters, the gable's top in timber boards, a red-brown roof (2014,
//                      2025); its low flat-roofed wing to the north (batch 5) also holds the neighbour w1527419589
// Guessed: fl-a's north and west sides, fl-b's east side and its south end, the backs (north sides) of fl-c and fl-e,
// the south sides of fl-d and fl-f (their balconies' places), the north sides of fl-g and fl-h and fl-h's wing. fl-i
// (w127047334, batch 7 of 11/1755/1025: a whole block of 67 × 79 m) is left as it was.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// The look of a house's windows (the wall material's `style`, js/flueelastrasse.js WINDOW_STYLES)
export const STYLE = { block: 0, modern: 1, chalet: 2, shutters: 3, cladding: 4 };

export const FLUEELASTRASSE = {
  // the bays and the storeys of every house's wall are laid out on this one grid in uv (m): u and v scaled to it
  grid: { bay: 3.0, storey: 3.0 },
  houses: [
    {
      id: 'a', osm: 'w1420409722', name: 'the new block',
      exclude: [{ x: 1154, z: -1819.9, r: 3 }, { x: 1140.2, z: -1825.9, r: 3 }, { x: 1153.3, z: -1830.9, r: 3 }],
      // (OpenStreetMap's outline: the survey predates the house)
      ring: [[1134.0, -1832.3], [1149.3, -1835.4], [1160.4, -1837.6], [1160.9, -1835.1], [1164.1, -1819.5], [1137.6, -1814.2]],
      foot: 3.6, storey: 3.0, floors: 5, bay: 3.0, style: STYLE.modern,
      wall: [0.42, 0.405, 0.38], plinth: [0.2, 0.2, 0.2], ground: [0.3, 0.3, 0.29],
      roof: { kind: 'flat', top: 19.0, thick: 0.25, fascia: [0.16, 0.165, 0.17] },
      balconies: [
        { side: 'south', from: 0.04, to: 0.96, out: 1.6, kind: 'glass', colour: [0.42, 0.41, 0.39] },
        { side: 'east', from: 0.04, to: 0.42, out: 1.6, kind: 'glass', colour: [0.42, 0.41, 0.39] }
      ],
      door: { side: 'south', at: 0.5, canopy: [0.16, 0.165, 0.17] }
    },
    {
      id: 'b', osm: 'w127047387', name: 'the long clad house',
      exclude: [{ x: 1171.3, z: -1778.4, r: 3 }],
      ring: [[1170.8, -1761.9], [1182.6, -1766.4], [1179.3, -1775.1], [1180.7, -1775.6], [1176.4, -1786.8], [1174.8, -1786.2], [1174.5, -1787.0],
        [1171.6, -1794.7], [1160.0, -1790.3]],
      foot: 3.9, storey: 2.95, floors: 5, bay: 2.7, style: STYLE.cladding,
      wall: [0.4, 0.415, 0.42], plinth: [0.26, 0.26, 0.255],
      roof: { kind: 'flat', top: 19.39, thick: 0.35, fascia: [0.11, 0.115, 0.12],
        ring: [[1170.3, -1760.6], [1183.9, -1765.8], [1180.6, -1774.5], [1181.9, -1775.0], [1177.0, -1788.1], [1175.4, -1787.5], [1172.1, -1796.0], [1158.7, -1790.9]] },
      // the winter gardens: glass boxes on the floors over the ground, round the north-west corner
      gardens: { side: 'west', from: 0, to: 3.6, out: 1.4, endOut: 0 },
      balconies: [{ side: 'east', from: 0.3, to: 0.8, out: 1.3, kind: 'rail', colour: [0.5, 0.5, 0.49], rail: [0.2, 0.21, 0.22] }],
      door: { side: 'north', at: 0.5, canopy: [0.11, 0.115, 0.12] }
    },
    {
      id: 'c', osm: 'w117138628', name: 'Am Flüelabach',
      exclude: [{ x: 1176.6, z: -1847.5, r: 3 }],
      ring: [[1167.5, -1840.5], [1187.3, -1844.0], [1185.5, -1854.4], [1165.7, -1850.9]],
      // (the ground falls two metres from the street to the north side: the basement in grey there)
      foot: 4.25, storey: 2.8, floors: 5, bay: 2.9, style: STYLE.block,
      wall: [0.56, 0.38, 0.12], plinth: [0.27, 0.27, 0.26],
      roof: { kind: 'flat', top: 18.75, thick: 0.4, fascia: [0.6, 0.6, 0.58],
        ring: [[1166.9, -1839.7], [1188.2, -1843.4], [1186.2, -1855.2], [1164.8, -1851.5]] },
      balconies: [{ side: 'south', from: 0.3, to: 0.7, out: 1.25, kind: 'solid', colour: [0.58, 0.58, 0.56] }],
      // the name on the south front's east side, in the band between the first and the second floor's windows
      lettering: { side: 'south', key: 'flueelabach', from: 0.74, w: 4.6, floor: 1 },
      door: { side: 'south', at: 0.86, canopy: [0.6, 0.6, 0.58] }
    },
    {
      id: 'd', osm: 'w127047379', name: 'the white house with the brown eaves',
      exclude: [{ x: 1211.3, z: -1795.7, r: 3 }],
      ring: [[1200.3, -1790.2], [1206.7, -1789.9], [1206.7, -1789.4], [1215.3, -1789.1], [1215.3, -1789.5], [1221.7, -1789.2], [1222.2, -1801.3], [1200.8, -1802.2]],
      foot: 4.05, storey: 2.9, floors: 5, bay: 2.8, style: STYLE.block,
      wall: [0.6, 0.6, 0.58], plinth: [0.3, 0.3, 0.29],
      roof: { kind: 'flat', top: 19.36, thick: 0.55, fascia: [0.075, 0.04, 0.022],
        ring: [[1199.3, -1789.2], [1205.7, -1788.9], [1205.7, -1788.5], [1216.2, -1788.0], [1216.2, -1788.4], [1222.6, -1788.1], [1223.2, -1802.2], [1199.9, -1803.2]] },
      // (the balconies on the jutting middle of the south front)
      balconies: [{ side: 'south', near: [1211.0, -1789.3], from: 0.03, to: 0.97, out: 1.5, kind: 'timber', colour: [0.5, 0.5, 0.49], rail: [0.3, 0.13, 0.045] }],
      stair: { side: 'north', at: 0.5, colour: [0.2, 0.09, 0.035] },
      door: { side: 'north', at: 0.5, canopy: [0.075, 0.04, 0.022] }
    },
    {
      id: 'e', osm: 'w117138597', name: 'the house with the geraniums',
      exclude: [{ x: 1210.7, z: -1843.7, r: 3 }],
      ring: [[1201.3, -1837.6], [1221.1, -1839.6], [1220.1, -1849.7], [1200.3, -1847.7]],
      foot: 4.2, storey: 2.85, floors: 5, bay: 2.8, style: STYLE.block,
      wall: [0.54, 0.57, 0.57], plinth: [0.3, 0.3, 0.3],
      // (its roof rises half a metre to the north)
      roof: { kind: 'flat', top: 19.0, rise: { north: 19.5 }, thick: 0.45, fascia: [0.09, 0.09, 0.095],
        ring: [[1200.4, -1836.5], [1222.2, -1838.8], [1221.0, -1850.8], [1199.2, -1848.6]] },
      balconies: [
        { side: 'south', from: 0.04, to: 0.46, out: 1.3, kind: 'solid', colour: [0.6, 0.61, 0.6] },
        { side: 'south', from: 0.58, to: 0.92, out: 1.3, kind: 'solid', colour: [0.6, 0.61, 0.6], flowers: true }
      ],
      door: { side: 'north', at: 0.5, canopy: [0.09, 0.09, 0.095] }
    },
    {
      id: 'f', osm: 'w127047359', name: 'the cream house',
      exclude: [{ x: 1252.6, z: -1810.8, r: 3 }],
      ring: [[1241.7, -1805.3], [1248.0, -1805.0], [1248.0, -1804.5], [1256.6, -1804.2], [1256.6, -1804.5], [1263.0, -1804.3], [1263.5, -1816.3], [1242.2, -1817.3]],
      foot: 4.15, storey: 2.9, floors: 5, bay: 2.8, style: STYLE.block,
      wall: [0.58, 0.49, 0.31], plinth: [0.28, 0.27, 0.25],
      roof: { kind: 'flat', top: 19.11, thick: 0.45, fascia: [0.07, 0.038, 0.02],
        ring: [[1240.6, -1804.3], [1247.0, -1804.0], [1247.0, -1803.6], [1257.5, -1803.1], [1257.6, -1803.5], [1263.9, -1803.2], [1264.5, -1817.3], [1241.2, -1818.3]] },
      balconies: [
        { side: 'south', near: [1252.3, -1804.4], from: 0.03, to: 0.97, out: 1.5, kind: 'timber', colour: [0.46, 0.45, 0.43], rail: [0.2, 0.08, 0.03] },
        { side: 'west', from: 0.55, to: 0.95, out: 1.3, kind: 'timber', colour: [0.46, 0.45, 0.43], rail: [0.2, 0.08, 0.03] }
      ],
      stair: { side: 'north', at: 0.5, colour: [0.2, 0.08, 0.03] },
      door: { side: 'north', at: 0.5, canopy: [0.07, 0.038, 0.02] }
    },
    {
      id: 'g', osm: 'w117138672', name: 'the chalet at the Flüela road',
      exclude: [{ x: 1379, z: -1864.3, r: 3 }],
      ring: [[1369.9, -1859.8], [1386.6, -1857.8], [1388.0, -1869.5], [1376.6, -1870.9], [1376.3, -1868.6], [1371.0, -1869.2]],
      foot: 6.75, storey: 2.75, floors: 3, bay: 2.6, style: STYLE.chalet,
      wall: [0.6, 0.6, 0.57], plinth: [0.32, 0.31, 0.3], gable: [0.6, 0.6, 0.57],
      roof: { kind: 'pitched', bucket: 'slate', soffit: [0.24, 0.11, 0.045], thick: 0.28, chimney: [1383.5, -1862.0],
        tris: [
          [[1380.6, 19.2, -1871.9], [1380.4, 19.2, -1870.5], [1389.7, 15.7, -1870.8]],
          [[1380.4, 19.2, -1870.5], [1379.0, 19.1, -1858.8], [1389.7, 15.7, -1870.8]],
          [[1389.7, 15.7, -1870.8], [1379.0, 19.1, -1858.8], [1387.9, 15.7, -1856.2]],
          [[1387.9, 15.7, -1856.2], [1379.0, 19.1, -1858.8], [1378.8, 19.1, -1857.3]],
          [[1378.8, 19.1, -1857.3], [1379.0, 19.1, -1858.8], [1368.2, 14.7, -1858.5]],
          [[1369.7, 14.7, -1870.9], [1368.2, 14.7, -1858.5], [1375.0, 16.9, -1870.3]],
          [[1368.2, 14.7, -1858.5], [1379.0, 19.1, -1858.8], [1375.0, 16.9, -1870.3]],
          [[1379.0, 19.1, -1858.8], [1380.4, 19.2, -1870.5], [1375.0, 16.9, -1870.3]],
          [[1375.0, 16.9, -1870.3], [1380.4, 19.2, -1870.5], [1375.3, 16.9, -1872.6]],
          [[1380.4, 19.2, -1870.5], [1380.6, 19.2, -1871.9], [1375.3, 16.9, -1872.6]]
        ] },
      balconies: [
        { side: 'south', from: 0.03, to: 0.45, out: 1.4, kind: 'timber', colour: [0.3, 0.14, 0.05], rail: [0.3, 0.14, 0.05], floors: [1] },
        { side: 'south', from: 0.3, to: 0.8, out: 1.3, kind: 'timber', colour: [0.3, 0.14, 0.05], rail: [0.3, 0.14, 0.05], floors: [2] },
        { side: 'east', from: 0.3, to: 0.75, out: 1.2, kind: 'timber', colour: [0.3, 0.14, 0.05], rail: [0.3, 0.14, 0.05], floors: [2] }
      ],
      attic: { side: 'south', w: 1.4, h: 1.2, frame: [0.24, 0.11, 0.045] },
      door: { side: 'east', at: 0.75, canopy: [0.24, 0.11, 0.045] }
    },
    {
      id: 'h', osm: 'w117138711', name: 'the house with the shutters',
      exclude: [{ x: 1407.4, z: -1862.7, r: 3 }],
      ring: [[1399.6, -1862.8], [1405.1, -1855.3], [1415.1, -1862.5], [1409.7, -1870.1]],
      foot: 7.15, storey: 2.8, floors: 3, bay: 2.6, style: STYLE.shutters,
      wall: [0.6, 0.59, 0.56], plinth: [0.32, 0.31, 0.3], gable: [0.22, 0.1, 0.045],
      roof: { kind: 'pitched', bucket: 'tiles', soffit: [0.22, 0.1, 0.045], thick: 0.25,
        tris: [
          [[1401.2, 19.1, -1858.0], [1402.4, 19.1, -1858.9], [1397.5, 16.4, -1863.2]],
          [[1397.5, 16.4, -1863.2], [1402.4, 19.1, -1858.9], [1410.0, 16.4, -1872.2]],
          [[1402.4, 19.1, -1858.9], [1412.5, 19.1, -1866.2], [1410.0, 16.4, -1872.2]],
          [[1410.0, 16.4, -1872.2], [1412.5, 19.1, -1866.2], [1413.7, 19.1, -1867.1]],
          [[1413.7, 19.1, -1867.1], [1412.5, 19.1, -1866.2], [1417.2, 16.7, -1862.2]],
          [[1417.2, 16.7, -1862.2], [1412.5, 19.1, -1866.2], [1404.8, 16.7, -1853.2]],
          [[1412.5, 19.1, -1866.2], [1402.4, 19.1, -1858.9], [1404.8, 16.7, -1853.2]],
          [[1402.4, 19.1, -1858.9], [1401.2, 19.1, -1858.0], [1404.8, 16.7, -1853.2]]
        ] },
      balconies: [{ side: 'south-west', from: 0.2, to: 0.8, out: 1.1, kind: 'timber', colour: [0.24, 0.11, 0.045], rail: [0.24, 0.11, 0.045], floors: [2] }]
    },
    {
      // fl-h's low wing to the north, its north half the neighbour w1527419589 (one volume in the survey, batch 5)
      id: 'h-wing', osm: 'w117138711', neighbour: 'w1527419589', name: 'the wing behind the house with the shutters',
      exclude: [{ x: 1406, z: -1876.7, r: 3 }],
      ring: [[1405.8, -1867.3], [1409.7, -1870.1], [1411.5, -1867.6], [1415.5, -1870.6], [1404.4, -1886.0], [1396.5, -1880.2]],
      foot: 6.85, storey: 2.65, floors: 3, bay: 2.6, style: STYLE.shutters,
      wall: [0.58, 0.57, 0.545], plinth: [0.32, 0.31, 0.3],
      roof: { kind: 'flat', top: 15.06, thick: 0.25, fascia: [0.2, 0.09, 0.04] },
      // where OpenStreetMap parts the two houses: across the wing between its long walls
      split: { east: [1410.85, -1877.05], dir: [-0.82, 0.573] }
    }
  ],
  // the lettering's atlas cells ([x, y, w, h] px)
  atlas: { size: [512, 128], cells: { flueelabach: [0, 0, 512, 112] } }
};

export const house = (id) => FLUEELASTRASSE.houses.find((h) => h.id === id);

const SIDES = {
  north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0],
  'south-west': [-Math.SQRT1_2, Math.SQRT1_2], 'south-east': [Math.SQRT1_2, Math.SQRT1_2],
  'north-west': [-Math.SQRT1_2, -Math.SQRT1_2], 'north-east': [Math.SQRT1_2, -Math.SQRT1_2]
};

/** A house's walls: their frames (wallFrame: `a` on the left seen from outside, `n` out), round its outline */
export function walls(h) {
  const ring = outwardRing(h.ring);
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    if (F.len >= 0.05) out.push(F);
  }
  return out;
}

/** The wall of a house facing `side` (the longest of those within 50° of it; `near`: the one whose middle lies nearest
 *  that point) */
export function sideWall(h, side, near = null) {
  const d = SIDES[side];
  const list = walls(h).filter((F) => F.n[0] * d[0] + F.n[1] * d[1] > 0.64 && F.len > 1.5);
  if (near) {
    const dist = (F) => { const [x, z] = onWall(F, F.len / 2); return Math.hypot(x - near[0], z - near[1]); };
    return list.sort((p, q) => dist(p) - dist(q))[0];
  }
  return list.sort((p, q) => q.len - p.len)[0];
}

/** A stretch of a wall from a spec { from, to } (shares of its length): [s0, s1] in metres along it */
export const stretch = (F, spec) => [spec.from * F.len, spec.to * F.len];

/** The top of a house's windowed floors (the last floor's top) */
export const floorsTop = (h) => h.foot + h.floors * h.storey;

/** The level of a floor's foot (0: the ground floor) */
export const floorAt = (h, k) => h.foot + k * h.storey;

// --- The pitched roofs ----------------------------------------------------------------------------------------------------
/** A roof's planes from its triangles: [{ n: [x, y, z], d }] with n·p = d, grouped by their normals */
export function roofPlanes(tris) {
  const planes = [];
  for (const [p, q, r] of tris) {
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const area = Math.hypot(...n);
    if (area < 1e-6) continue;
    n = n.map((c) => c / area);
    if (n[1] < 0) n = n.map((c) => -c);
    const same = planes.find((P) => P.n[0] * n[0] + P.n[1] * n[1] + P.n[2] * n[2] > 0.995);
    // (the largest triangle of a plane sets it)
    if (same) { if (area > same.area) Object.assign(same, { n, d: n[0] * p[0] + n[1] * p[1] + n[2] * p[2], area }); continue; }
    planes.push({ n, d: n[0] * p[0] + n[1] * p[1] + n[2] * p[2], area });
  }
  return planes;
}
const planeY = (P, x, z) => (P.d - P.n[0] * x - P.n[2] * z) / P.n[1];

/** The roof's height over a point (a pitched roof: the lowest of its planes there; a flat one: its top or its rise) */
export function roofY(h, x, z) {
  const R = h.roof;
  if (R.kind === 'pitched') return Math.min(...roofPlanes(R.tris).map((P) => planeY(P, x, z)));
  if (!R.rise) return R.top;
  // (a rise to the north: the roof's outline from its south edge to its north edge)
  const zs = (R.ring || h.ring).map((q) => q[1]), z0 = Math.max(...zs), z1 = Math.min(...zs);
  return R.top + (R.rise.north - R.top) * Math.min(1, Math.max(0, (z0 - z) / (z0 - z1)));
}

/** The walls' tops along a wall: [[s, y], …] from its start to its end, a point wherever the roof's planes change */
export function wallTop(h, F) {
  const at = (s) => { const [x, z] = onWall(F, s); return roofY(h, x, z) - (h.roof.kind === 'flat' ? h.roof.thick : 0); };
  const ss = [0, F.len];
  if (h.roof.kind === 'pitched') {
    const planes = roofPlanes(h.roof.tris);
    for (let i = 0; i < planes.length; i++) for (let j = i + 1; j < planes.length; j++) {
      // where two planes meet along the wall: y_i(s) = y_j(s), both linear in s
      const f = (s) => { const [x, z] = onWall(F, s); return planeY(planes[i], x, z) - planeY(planes[j], x, z); };
      const f0 = f(0), f1 = f(F.len);
      if (f0 * f1 < 0) ss.push((f0 / (f0 - f1)) * F.len);
    }
  }
  return [...new Set(ss.map((s) => Math.round(s * 1e4) / 1e4))].sort((p, q) => p - q).map((s) => [s, at(s)]);
}

/** The roof's outline edges (the triangles' edges used once): [[p, q], …] of [x, y, z] */
export function roofEdges(tris) {
  const key = (p) => `${p[0]},${p[1]},${p[2]}`;
  const count = new Map();
  for (const t of tris) for (let i = 0; i < 3; i++) {
    const p = t[i], q = t[(i + 1) % 3], k = [key(p), key(q)].sort().join('|');
    const e = count.get(k);
    if (e) e.n++; else count.set(k, { n: 1, p, q });
  }
  return [...count.values()].filter((e) => e.n === 1).map((e) => [e.p, e.q]);
}

// --- The player's walls ---------------------------------------------------------------------------------------------------
// Where a line through `p` along `d` meets the segment a–b (or null)
function cross(p, d, a, b) {
  const e = [b[0] - a[0], b[1] - a[1]], den = d[0] * e[1] - d[1] * e[0];
  if (Math.abs(den) < 1e-9) return null;
  const t = ((a[0] - p[0]) * e[1] - (a[1] - p[1]) * e[0]) / den, s = ((a[0] - p[0]) * d[1] - (a[1] - p[1]) * d[0]) / den;
  return s >= -1e-9 && s <= 1 + 1e-9 ? { t, at: [p[0] + d[0] * t, p[1] + d[1] * t] } : null;
}

/** A ring cut in two by the line through `p` along `d`: [the part left of it (seen along d), the part right of it] */
export function splitRing(ring, p, d) {
  const side = (q) => (q[0] - p[0]) * d[1] - (q[1] - p[1]) * d[0];
  const parts = [[], []];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], sa = side(a), sb = side(b);
    parts[sa < 0 ? 0 : 1].push(a);
    if (sa * sb < 0) { const c = cross(p, d, a, b); parts[0].push(c.at); parts[1].push(c.at); }
  }
  return parts;
}

/** The outlines the player's walls stand on, per OpenStreetMap building: Map osm → [ring, …] */
export function footprints() {
  const out = new Map();
  const add = (osm, ring) => { if (!out.has(osm)) out.set(osm, []); out.get(osm).push(ring.map(([x, z]) => [Math.round(x * 100) / 100, Math.round(z * 100) / 100])); };
  for (const h of FLUEELASTRASSE.houses) {
    if (!h.split) { add(h.osm, h.ring); continue; }
    const [a, b] = splitRing(h.ring, h.split.east, h.split.dir);
    // (the part holding the wing's south-east corner is the house's, the other the neighbour's)
    const own = a.some((q) => q[0] === 1415.5 && q[1] === -1870.6) ? [a, b] : [b, a];
    add(h.osm, own[0]);
    add(h.neighbour, own[1]);
  }
  return out;
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
