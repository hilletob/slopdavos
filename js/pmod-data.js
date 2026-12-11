// The PMOD/WRC, the Physikalisch-Meteorologisches Observatorium Davos and World Radiation Center (Dorfstrasse 33,
// 7260 Davos Dorf; js/pmod.js): its volumes, the floors' grid, the surveyed roofs, the front's projecting bay with the
// dome, the dormer storey, the entrance porch, the wing's gable, the roof deck with the radiometers. Pure data and frame
// maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1755/1027, batches 2 and 1): the main block, 25.1 × 17.6 m, its walls up to y 40
// and a hipped roof with half-hipped ends up to its ridge at 49.9, the ends rising as gables to 46.2; the lower wing on
// its west-north-west end, 11 m wide, a steep gable towards the forecourt (its ridge at 45.1, its eaves at 38.5).
// Heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js); the forecourt before the front lies at y ≈ 30,
// the ground falls to 26.2 at the east-south-east corner. OpenStreetMap's footprint is w110784088. The look after
// photographs of the forecourt (the front, facing south-south-west, and the wing's gable beside it), one from up the
// meadow behind (the back, facing north-north-east, and the east-south-east end with its attic and roof deck) and one
// from the slope west of it: cream plaster on a rubble-stone plinth, windows in white frames, the round-arched entrance
// in a porch before the central bay, the bay rising through a dormer storey to a silver dome with an observing slit,
// the roof's southern slopes covered with dark solar panels, the back's slope bare metal, the concrete stair on the back.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// The main block's walls at the ground (the corners of its eaves at y 40): A (west-north-west end of the front),
// B (east-south-east end of the front), C, D
const A = [1072.4, -1996.9], B = [1093.8, -1983.8], C = [1103.1, -1998.8], D = [1081.7, -2011.9];
// The wing's walls: W3 → W2 its gable towards the forecourt, W2 → W1 its side towards the main block's front, W5 on the
// main block's end wall
const W1 = [1073.3, -1996.3], W2 = [1068.2, -1988.4], W3 = [1058.9, -1994.3], W4 = [1068.1, -2008.9], W5 = [1076.5, -2003.5];

const t = (a, b, c) => [a, b, c];
// The roofs' triangles as surveyed ([x, y, z] each). The main block's: its long slopes from the eaves (y 39, a metre out
// of the walls) to the ridge, the half-hips at the ends, the verges' overhangs; the half-hip of the east-south-east end
// left out (its attic rises to a flat deck there instead, as the photographs show)
const MAIN_ROOF = [
  t([1096.8, 46.2, -1988.6], [1095.7, 49.9, -1993.0], [1094.4, 41.0, -1984.6]),
  t([1095.7, 49.9, -1993.0], [1079.8, 49.9, -2002.7], [1094.4, 41.0, -1984.6]),
  t([1094.4, 41.0, -1984.6], [1079.8, 49.9, -2002.7], [1073.0, 41.0, -1997.8]),
  t([1073.0, 41.0, -1997.8], [1079.8, 49.9, -2002.7], [1075.4, 46.2, -2001.8]),
  t([1075.4, 46.2, -2001.8], [1079.8, 49.9, -2002.7], [1078.7, 46.2, -2007.0]),
  t([1078.7, 46.2, -2007.0], [1079.8, 49.9, -2002.7], [1081.1, 41.0, -2011.0]),
  t([1079.8, 49.9, -2002.7], [1095.7, 49.9, -1993.0], [1081.1, 41.0, -2011.0]),
  t([1081.1, 41.0, -2011.0], [1095.7, 49.9, -1993.0], [1102.5, 41.0, -1997.9]),
  t([1095.7, 49.9, -1993.0], [1100.1, 46.2, -1993.9], [1102.5, 41.0, -1997.9]),
  t([1102.5, 41.0, -1997.9], [1100.1, 46.2, -1993.9], [1101.1, 45.4, -1994.1]),
  t([1100.1, 46.2, -1993.9], [1096.8, 46.2, -1988.6], [1101.1, 45.4, -1994.1]),
  t([1101.1, 45.4, -1994.1], [1096.8, 46.2, -1988.6], [1097.1, 45.4, -1987.6]),
  t([1096.8, 46.2, -1988.6], [1094.4, 41.0, -1984.6], [1097.1, 45.4, -1987.6]),
  t([1097.1, 45.4, -1987.6], [1094.4, 41.0, -1984.6], [1094.1, 39.0, -1982.7]),
  t([1094.4, 41.0, -1984.6], [1073.0, 41.0, -1997.8], [1094.1, 39.0, -1982.7]),
  t([1094.1, 39.0, -1982.7], [1073.0, 41.0, -1997.8], [1071.4, 39.0, -1996.6]),
  t([1071.4, 39.0, -1996.6], [1073.0, 41.0, -1997.8], [1074.4, 45.4, -2001.5]),
  t([1073.0, 41.0, -1997.8], [1075.4, 46.2, -2001.8], [1074.4, 45.4, -2001.5]),
  t([1074.4, 45.4, -2001.5], [1075.4, 46.2, -2001.8], [1078.4, 45.4, -2008.0]),
  t([1075.4, 46.2, -2001.8], [1078.7, 46.2, -2007.0], [1078.4, 45.4, -2008.0]),
  t([1078.7, 46.2, -2007.0], [1081.1, 41.0, -2011.0], [1078.4, 45.4, -2008.0]),
  t([1078.4, 45.4, -2008.0], [1081.1, 41.0, -2011.0], [1081.4, 39.0, -2012.9]),
  t([1081.4, 39.0, -2012.9], [1081.1, 41.0, -2011.0], [1104.1, 39.0, -1999.0]),
  t([1081.1, 41.0, -2011.0], [1102.5, 41.0, -1997.9], [1104.1, 39.0, -1999.0]),
  t([1102.5, 41.0, -1997.9], [1101.1, 45.4, -1994.1], [1104.1, 39.0, -1999.0])
];
// The wing's: a gable roof, its ridge at 45.1 running back into the main block's end, hipped against it
const WING_ROOF = [
  t([1070.2, 45.1, -2001.6], [1063.7, 45.1, -1991.3], [1072.4, 40.4, -1996.9]),
  t([1073.9, 38.5, -1996.0], [1073.3, 39.3, -1996.3], [1068.5, 38.5, -1987.3]),
  t([1073.3, 39.3, -1996.3], [1072.4, 40.4, -1996.9], [1068.5, 38.5, -1987.3]),
  t([1072.4, 40.4, -1996.9], [1063.7, 45.1, -1991.3], [1068.5, 38.5, -1987.3]),
  t([1068.5, 38.5, -1987.3], [1063.7, 45.1, -1991.3], [1063.3, 45.1, -1990.7]),
  t([1063.3, 45.1, -1990.7], [1063.7, 45.1, -1991.3], [1057.9, 38.5, -1994.1]),
  t([1063.7, 45.1, -1991.3], [1070.2, 45.1, -2001.6], [1057.9, 38.5, -1994.1]),
  t([1070.2, 45.1, -2001.6], [1068.2, 39.3, -2008.8], [1057.9, 38.5, -1994.1]),
  t([1057.9, 38.5, -1994.1], [1068.2, 39.3, -2008.8], [1067.9, 38.5, -2009.9]),
  t([1067.9, 38.5, -2009.9], [1068.2, 39.3, -2008.8], [1076.9, 38.5, -2004.2]),
  t([1076.9, 38.5, -2004.2], [1068.2, 39.3, -2008.8], [1076.5, 39.3, -2003.5]),
  t([1076.5, 39.3, -2003.5], [1068.2, 39.3, -2008.8], [1076.0, 40.5, -2002.7]),
  t([1068.2, 39.3, -2008.8], [1070.2, 45.1, -2001.6], [1076.0, 40.5, -2002.7]),
  t([1070.2, 45.1, -2001.6], [1072.4, 40.4, -1996.9], [1076.0, 40.5, -2002.7])
];

export const PMOD = {
  // swissBUILDINGS3D's two batches (their centres): left out of the streamed tiles
  exclude: [{ x: 1087.8, z: -1997.9, r: 3 }, { x: 1067.4, z: -1998.6, r: 3 }],
  osm: 'w110784088',
  storey: 3.2,
  base: 25.0, // how far down the walls reach (the ground's lowest at the east-south-east corner: 26.2)
  // The main block: its walls up to the eaves (y 40) and the ends' gables; `line` a floor's top (the windows' grid
  // counts down from it: the ground floor's windows over the forecourt from 32.85, the first floor's from 36.05)
  main: { id: 'main', ring: [A, B, C, D], line: 38.4, eave: 40.0, roof: MAIN_ROOF },
  // The wing: its gable towards the forecourt closed but for the door and a few windows (js/pmod.js), its sides with the
  // floors' windows; its eaves at 39.4 over the walls
  wing: { id: 'wing', ring: [W1, W2, W3, W4, W5], line: 39.4, eave: 39.4, roof: WING_ROOF, gable: { a: W3, b: W2 } },
  // The front (south-south-west) of the main block, a on the left for someone standing before it
  front: { a: A, b: B },
  // The east-south-east end: its attic between the gable's shoulders (m along the wall) rising to the deck at the
  // ridge's height; two floors of windows in it, the round window over them
  attic: { a: B, b: C, from: 5.7, to: 11.9, top: 49.9, windowsTo: 44.8, oculus: { y: 46.95, r: 0.55 } },
  // The deck on the attic: the triangle between its shoulders and the ridge's end; the railing round it; the radiometers
  // (where on the deck: weights of its three corners)
  deck: {
    ring: [[1096.8, -1988.6], [1100.1, -1993.9], [1095.7, -1993.0]], y: 49.9, rail: 1.0,
    instruments: [[0.55, 0.25, 0.2], [0.25, 0.55, 0.2], [0.34, 0.33, 0.33], [0.2, 0.2, 0.6]]
  },
  // Along the front (m from A, out of it): the central bay rising to the dome, the dormer storey behind it under its
  // hipped roof, the porch before the bay with the round-arched entrance
  bay: { half: 2.45, out: 1.2, top: 43.6, line: 43.6 },
  dormer: { half: 7.6, face: -0.9, back: -5.5, foot: 40.0, eave: 43.6, line: 43.6, overhang: 0.4, ridge: 45.3 },
  dome: { at: -0.4, r: 1.75, drum: 44.2, top: 46.6, finial: 47.0, slit: 0.2 },
  // (the porch's front: its decal from under the steps' foot to under the roof, the threshold, the arch's springing)
  porch: { half: 2.4, from: 0.9, out: 2.9, top: 35.0, arch: { y0: 28.75, y1: 34.75, sill: 29.9, spring: 32.4 } },
  // The wing's gable (m along it from W3): the door, the windows beside it, two on the floor over it, the pair in the
  // gable; [s, half width, sill, head]
  gable: {
    door: { s: 5.5, w: 2.8, y0: 29.4, y1: 33.6, sill: 29.8 },
    windows: [[3.0, 0.62, 31.35, 32.65], [8.0, 0.62, 31.35, 32.65], [3.0, 0.55, 34.6, 36.3], [8.0, 0.55, 34.6, 36.3], [5.5, 0.75, 41.3, 42.6]]
  },
  // The concrete stair on the back (C → D, m from C): its wall, the landings beside it
  stair: { from: 18.6, to: 21.4, out: 2.7, wall: 0.3, top: 41.0, landings: [32.0, 35.2, 38.4] }
};

const front = () => wallFrame(PMOD.front.a, PMOD.front.b);
const rect = (F, s0, s1, o0, o1) => [onWall(F, s0, o0), onWall(F, s1, o0), onWall(F, s1, o1), onWall(F, s0, o1)];

/** The middle of the front (m along it) */
export const frontMid = () => front().len / 2;
/** The central bay, the dormer storey and the porch: their outlines (world x, z) */
export function bayRing() { const F = front(), m = F.len / 2, b = PMOD.bay; return rect(F, m - b.half, m + b.half, PMOD.dormer.face, b.out); }
export function dormerRing() { const F = front(), m = F.len / 2, d = PMOD.dormer; return rect(F, m - d.half, m + d.half, d.back, d.face); }
export function porchRing() { const F = front(), m = F.len / 2, p = PMOD.porch; return rect(F, m - p.half, m + p.half, p.from, p.out); }
/** The stair on the back: its outline */
export function stairRing() { const F = wallFrame(C, D), s = PMOD.stair; return rect(F, s.from, s.to, -0.2, s.out); }

/** The outlines the player's walls stand on at the ground (js/landmarks.js SURVEYED_FOOTPRINTS): the main block, the
 *  wing, the central bay, the porch, the stair (the dormer storey sits on the roof) */
export const groundOutlines = () => [PMOD.main.ring, PMOD.wing.ring, bayRing(), porchRing(), stairRing()];

/** The height of a roof (its triangles, [[x, y, z] × 3]) over a point, or null where none lies over it */
export function roofY(tris, x, z) {
  let best = null;
  for (const [p, q, r] of tris) {
    const d = (q[2] - r[2]) * (p[0] - r[0]) + (r[0] - q[0]) * (p[2] - r[2]);
    if (Math.abs(d) < 1e-9) continue;
    const l1 = ((q[2] - r[2]) * (x - r[0]) + (r[0] - q[0]) * (z - r[2])) / d;
    const l2 = ((r[2] - p[2]) * (x - r[0]) + (p[0] - r[0]) * (z - r[2])) / d;
    const l3 = 1 - l1 - l2;
    if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
    const y = l1 * p[1] + l2 * q[1] + l3 * r[1];
    if (best === null || y > best) best = y;
  }
  return best;
}

/**
 * The top of a wall a → b (one of `part`'s) under its roof: [[s, y], …] from 0 to its length, the roof's height a step
 * inside the wall less its thickness (the eaves' height where no roof lies over it); the attic's span flat at its top
 */
export function wallTop(part, a, b) {
  const F = wallFrame(a, b), at = PMOD.attic;
  const isAttic = part.id === 'main' && near(a, at.a) && near(b, at.b);
  const y = (s) => { const r = roofY(part.roof, ...onWall(F, s, -0.12)); return r === null ? part.eave : Math.max(part.eave, r - 0.15); };
  const pts = [];
  const run = (s0, s1) => { const n = Math.max(1, Math.ceil((s1 - s0) / 0.5)); for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n; pts.push([s, y(s)]); } };
  if (isAttic) { run(0, at.from); pts.push([at.from, at.top], [at.to, at.top]); run(at.to, F.len); } else run(0, F.len);
  // (points on a straight run dropped)
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = out[out.length - 1], q = pts[i], r = pts[i + 1];
    if (r[0] - p[0] < 1e-9 || q[0] - p[0] < 1e-9 || Math.abs(p[1] + (q[0] - p[0]) * (r[1] - p[1]) / (r[0] - p[0]) - q[1]) > 0.02) out.push(q);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** The parts the player cannot stand in: the outline a point lies in, or null */
export function partAt(x, z) {
  const names = ['main', 'wing', 'bay', 'porch', 'stair'];
  const rings = groundOutlines();
  for (let i = 0; i < rings.length; i++) if (pointInRing(rings[i], x, z)) return names[i];
  return null;
}

const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
