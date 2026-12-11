// The Hotel Bünda in Davos Dorf (js/buenda.js): its outline and pitched roofs as surveyed, the floors' grid, the gable's
// timber panel and balconies, the terrace with its fence and awnings, the Bündastübli in the corner. Pure data and frame
// maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1755/1021 batch 1, the hotel with its west and east wings under one broad gable
// roof; 11/1755/1022 batch 2, the low annex on the north-east under a roof of its own), heights in the world frame
// (y = m a.s.l. − 1558, js/davos-frame.js). The ridge runs north–south across the house (10.59, off the middle towards
// the west), so the long south front on the terrace and the north front are gables; the west slope reaches down to the
// lower west part (eaves 5.27), the east slope over the east wing to 4.15. The ground lies at y −2.0 to −2.2 along the
// south front, −2.4 to −3.0 at the east wing and −3.1 to −3.9 on the north. OpenStreetMap's footprint is w127034226;
// it stands up to 1.1 m off the surveyed walls and takes in the Bündastübli. The look after the hotel's own photograph
// of a summer's day, taken from the air over the meadow south-south-east of the house: the south gable with its long
// balcony and the dark timber panel up its middle, the east wing stepped back behind the Bündastübli, the terrace with
// its awnings, parasols and board fence. The north and west sides are on no photograph.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// The south front's frame: its south-west corner, along it to the east (u), out of it to the south-south-west (n)
const FRONT_A = [1045.1, -1367.3], FRONT_B = [1062.6, -1361.6];
const F0 = wallFrame(FRONT_A, FRONT_B);
/** A point in the south front's frame: s m along it from its west corner, o m out of it (world [x, z]) */
export const atFront = (s, o = 0) => onWall(F0, s, o).map((v) => Math.round(v * 100) / 100);

export const BUENDA = {
  // swissBUILDINGS3D's two buildings (their centres): left out of the streamed tiles
  exclude: [{ x: 1057.3, z: -1371.5, r: 3 }, { x: 1070.9, z: -1376.9, r: 3 }],
  osm: 'w127034226',
  shop: 'n2349238565', // the restaurant's node (js/shops-data.js): the house carries its own name
  base: -6.0, // how far down the walls reach (the survey's floor lies at −3.77)
  floor: -1.6, // the ground floor's floor, a step over the terrace
  storey: 2.9,
  bay: 2.7,
  // a window in its storey (m up from the floor) and its half width; the shutters beside it
  win: { lo: 0.85, hi: 2.25, half: 0.5, shutter: 0.46 },
  roofT: 0.22, // the roof's thickness: the walls end under it
  // The walls on the ground (world x, z), the south front first; `annex` the low annex's walls (under its own roof)
  ring: [[1045.1, -1367.3], [1062.6, -1361.6], [1063.6, -1365.2], [1073.1, -1362.1], [1076.5, -1372.5], [1077.6, -1375.7], [1064.9, -1379.9],
    [1063.8, -1376.7], [1057.1, -1378.8], [1049.8, -1381.2], [1048.6, -1377.5], [1040.9, -1380.0], [1037.9, -1370.9], [1045.4, -1368.5]],
  annex: [[1076.5, -1372.5], [1077.6, -1375.7], [1064.9, -1379.9], [1063.8, -1376.7]],
  // The roofs as surveyed: triangles [x, y, z × 3]
  roofs: {
    main: [
      [1049.13, 7.85, -1382.47, 1056.97, 10.59, -1378.87, 1057.28, 10.59, -1379.82],
      [1070.52, 6.43, -1375.52, 1057.28, 10.59, -1379.82, 1070.21, 6.43, -1374.57],
      [1057.28, 10.59, -1379.82, 1056.97, 10.59, -1378.87, 1070.21, 6.43, -1374.57],
      [1076.84, 4.45, -1373.46, 1076.53, 4.45, -1372.51, 1077.79, 4.15, -1373.16],
      [1077.79, 4.15, -1373.16, 1076.53, 4.45, -1372.51, 1073.78, 4.15, -1360.81],
      [1076.53, 4.45, -1372.51, 1070.21, 6.43, -1374.57, 1073.78, 4.15, -1360.81],
      [1073.78, 4.15, -1360.81, 1070.21, 6.43, -1374.57, 1064.26, 7.14, -1363.91],
      [1070.21, 6.43, -1374.57, 1056.97, 10.59, -1378.87, 1064.26, 7.14, -1363.91],
      [1056.97, 10.59, -1378.87, 1052.43, 10.59, -1364.91, 1064.26, 7.14, -1363.91],
      [1064.26, 7.14, -1363.91, 1052.43, 10.59, -1364.91, 1063.25, 7.1, -1360.34],
      [1063.25, 7.1, -1360.34, 1052.43, 10.59, -1364.91, 1052.12, 10.59, -1363.96],
      [1052.12, 10.59, -1363.96, 1052.43, 10.59, -1364.91, 1043.92, 7.83, -1366.62],
      [1043.92, 7.83, -1366.62, 1052.43, 10.59, -1364.91, 1044.18, 7.8, -1367.78],
      [1036.66, 5.27, -1370.22, 1044.18, 7.8, -1367.78, 1040.24, 5.27, -1381.23],
      [1040.24, 5.27, -1381.23, 1044.18, 7.8, -1367.78, 1047.93, 7.85, -1378.72],
      [1044.18, 7.8, -1367.78, 1052.43, 10.59, -1364.91, 1047.93, 7.85, -1378.72],
      [1052.43, 10.59, -1364.91, 1056.97, 10.59, -1378.87, 1047.93, 7.85, -1378.72],
      [1056.97, 10.59, -1378.87, 1049.13, 7.85, -1382.47, 1047.93, 7.85, -1378.72]
    ],
    annex: [
      [1070.52, 6.43, -1375.52, 1071.26, 6.43, -1377.8, 1063.81, 4.3, -1376.65],
      [1062.86, 3.99, -1376.96, 1063.81, 4.3, -1376.65, 1064.21, 3.99, -1381.14],
      [1063.81, 4.3, -1376.65, 1071.26, 6.43, -1377.8, 1064.21, 3.99, -1381.14],
      [1064.21, 3.99, -1381.14, 1071.26, 6.43, -1377.8, 1071.57, 6.43, -1378.75],
      [1071.57, 6.43, -1378.75, 1071.26, 6.43, -1377.8, 1078.84, 4.15, -1376.38],
      [1077.79, 4.15, -1373.15, 1078.84, 4.15, -1376.38, 1076.84, 4.45, -1373.46],
      [1078.84, 4.15, -1376.38, 1071.26, 6.43, -1377.8, 1076.84, 4.45, -1373.46],
      [1071.26, 6.43, -1377.8, 1070.52, 6.43, -1375.52, 1076.84, 4.45, -1373.46],
      [1076.53, 4.45, -1372.51, 1076.84, 4.45, -1373.46, 1070.21, 6.43, -1374.57],
      [1076.84, 4.45, -1373.46, 1070.52, 6.43, -1375.52, 1070.21, 6.43, -1374.57],
      [1070.52, 6.43, -1375.52, 1063.81, 4.3, -1376.65, 1070.21, 6.43, -1374.57]
    ]
  },
  // The main block's north wall going on over the annex's roof up to the main roof (from the annex's corner east)
  overAnnex: { a: [1063.8, -1376.7], b: [1070.21, -1374.57] },
  front: { a: FRONT_A, b: FRONT_B },
  // In the south front's frame (s along it from its west corner, o out of it): the ridge over it, the dark timber panel
  // up the gable's middle from the second floor, the two balconies, the awnings over the terrace, the door, the name
  ridgeS: 7.68,
  panel: { s0: 3.98, s1: 11.38 },
  balconies: [
    { s0: 0.3, s1: 18.1, floor: 1, out: 1.35 }, // the long one on the first floor
    { s0: 3.6, s1: 11.76, floor: 2, out: 1.1 } // the panel's on the second
  ],
  awnings: [[1.5, 5.5], [5.7, 9.7], [9.9, 13.9]],
  awning: { y0: 0.95, y1: 0.42, out: 2.8, stripe: 0.3 },
  door: { s0: 16.2, s1: 17.4 },
  name: { s0: 12.6, s1: 17.4, y0: 4.75, y1: 5.45 },
  // The terrace before the south front: a paved deck (s, o) at the ground's highest under it, a board fence on its
  // front and ends with a gap for the steps, three parasols
  deck: { s0: -7.7, s1: 28.6, o0: -3.7, o1: 8.5, y: -1.95 },
  steps: [13.6, 15.6],
  parasols: [[-4.2, 4.0], [2.6, 5.4], [8.4, 5.8]],
  fenceHeight: 1.05,
  // The Bündastübli in the corner before the east wing (inside OSM's footprint): a glazed timber room under a little
  // gable, its sign on the front (s along the front, o out of it)
  stuebli: { s0: 18.4, s1: 22.24, o0: -3.7, o1: 0.5, eave: 2.65, ridge: 3.4, sign: { w: 2.8, y0: 2.18, y1: 2.6 } },
  // The chimneys on the roof (s, o in the front's frame)
  chimneys: [[12.0, -6.0], [14.8, -8.5], [17.5, -10.5], [22.0, -9.0], [25.6, -6.8]]
};

export const frontFrame = () => F0;

/** The roof's height over (x, z): the highest of the part's triangles there ('main', 'annex' or both), or null */
export function roofY(x, z, part = null) {
  let best = null;
  for (const name of part ? [part] : Object.keys(BUENDA.roofs)) {
    for (const t of BUENDA.roofs[name]) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = t;
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(d) < 1e-9) continue;
      const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
      const l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
      const l3 = 1 - l1 - l2;
      if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
      const y = l1 * ay + l2 * by + l3 * cy;
      if (best === null || y > best) best = y;
    }
  }
  return best;
}

const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
/** Which roof a wall a → b stands under: the annex's walls under the annex's */
export const wallPart = (a, b) => (BUENDA.annex.some((p, i) => i < BUENDA.annex.length - 1 && ((near(p, a) && near(BUENDA.annex[i + 1], b)) || (near(p, b) && near(BUENDA.annex[i + 1], a)))) ? 'annex' : 'main');

/**
 * The top of the wall in frame F under its roof: [{ s, y }] at the wall's ends and wherever it passes under a roof
 * triangle's edge (linear between them), y the roof's underside (the survey's roof less its thickness)
 */
export function wallTops(F, part) {
  const S = new Set([0, F.len]);
  const [ax, az] = F.a, dx = F.u[0] * F.len, dz = F.u[1] * F.len;
  for (const t of BUENDA.roofs[part]) {
    for (let i = 0; i < 3; i++) {
      const p = [t[i * 3], t[i * 3 + 2]], q = [t[((i + 1) % 3) * 3], t[((i + 1) % 3) * 3 + 2]];
      const ex = q[0] - p[0], ez = q[1] - p[1], den = dx * ez - dz * ex;
      if (Math.abs(den) < 1e-9) continue;
      const w = ((p[0] - ax) * ez - (p[1] - az) * ex) / den, v = ((p[0] - ax) * dz - (p[1] - az) * dx) / den;
      // (a kink within 10 cm of the wall's end is its corner's)
      if (w * F.len > 0.1 && w * F.len < F.len - 0.1 && v >= -1e-6 && v <= 1 + 1e-6) S.add(w * F.len);
    }
  }
  const out = [];
  for (const s of [...S].sort((a, b) => a - b)) {
    if (out.length && s - out[out.length - 1].s < 0.02) continue;
    const sc = Math.min(F.len - 0.02, Math.max(0.02, s));
    let y = null;
    for (const o of [-0.05, -0.3, 0.05, 0.3]) { y = roofY(...onWall(F, sc, o), part); if (y !== null) break; }
    out.push({ s, y: y - BUENDA.roofT });
  }
  return out;
}

/** The height of a wall's top s m along it, from wallTops */
export function topAt(tops, s) {
  if (s <= tops[0].s) return tops[0].y;
  for (let i = 1; i < tops.length; i++) {
    const p = tops[i - 1], q = tops[i];
    if (s <= q.s) return p.y + ((q.y - p.y) * (s - p.s)) / Math.max(1e-9, q.s - p.s);
  }
  return tops[tops.length - 1].y;
}

/** The Bündastübli's outline on the ground (world x, z): against the front's east end and the east wing */
export function stuebliRing() {
  const S = BUENDA.stuebli;
  return [atFront(S.s0, S.o1), atFront(S.s0, 0), BUENDA.ring[2], atFront(S.s1, S.o0), atFront(S.s1, S.o1)];
}

/** The outlines the walls stand on at the ground (the player's walls, js/landmarks.js): the house and the Stübli */
export const groundOutlines = () => [BUENDA.ring, stuebliRing()];

/** The terrace's fence: its straight runs as world [a, b] (the front either side of the steps, the two ends) */
export function fenceRuns() {
  const D = BUENDA.deck, [g0, g1] = BUENDA.steps;
  return [
    [atFront(D.s0, D.o1), atFront(g0, D.o1)],
    [atFront(g1, D.o1), atFront(D.s1, D.o1)],
    [atFront(D.s0, -1.0), atFront(D.s0, D.o1)],
    [atFront(D.s1, D.o1), atFront(D.s1, D.o0 + 0.25)]
  ];
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
