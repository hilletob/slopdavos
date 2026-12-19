// The big stable at the Duchliweg's end (the building register: Duchliweg 16.1, a stable of 1999, 723 m²), rebuilt by
// hand in js/duchli-stall.js. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (batch 0 of 11/1757/1012: the hall under its one long roof, 11.6 m at its western eaves to
// 12.5 m at its eastern; batch 3: the lower wings to the west and north under flat roofs at 8.6–8.7), the aerial
// photograph (the roof covered in solar panels, wrapped bales of silage by its eastern side) and the user's photographs
// IMG_5233/5234 of December 2026 from the meadow east of it: an open barn of weathered dark red-brown larch in upright
// boards, its eastern long side open at the foot over the feeding fence and the passages, the monopitch roof far out over
// its eaves on braces, the low wing a shed of the same boards under a flat roof. Its back and the wings' doors are guessed.
import { outwardRing, wallFrame, onWall, pointInRing } from './spital-data.js';

export { outwardRing, wallFrame, onWall, pointInRing };

export const STALL = {
  osm: 'w155219041',
  exclude: [{ x: 1470, z: -355.9, r: 3 }, { x: 1477.7, z: -361.3, r: 3 }],
  // the walls' foot under the ground
  base: 1.25,
  // the hall: its outline, its western eaves' corners first (the survey's roof 11.61 there, 12.5 at the eastern eaves)
  hall: [[1461.57, -369.38], [1478.29, -343.13], [1493.88, -353.06], [1477.15, -379.3]],
  low: 11.61, high: 12.5,
  // the roof out over the walls: past the eastern eaves, the western, and the ends
  over: { east: 2.2, west: 1.0, ends: 1.2 },
  // the wings to the west and north (and the hall's floor plan within them), under one flat roof
  wing: [[1466.02, -378.06], [1469.48, -372.63], [1463.64, -368.92], [1478.75, -345.2], [1484.58, -348.92], [1485.31, -347.77],
    [1479.69, -344.19], [1482.86, -339.23], [1474.3, -333.78], [1454.56, -364.76], [1458.27, -367.12], [1455.55, -371.39]],
  wingTop: 8.66,
  // the eastern long side open at the foot up to `top` over the ground: posts every `bay` m, the feeding fence in every
  // bay but the passages (bay indices from the south)
  open: { top: 4.2, bay: 3.9, depth: 1.2, passages: [2, 5] },
  // the wrapped bales by the eastern side: rows from its south end, along the wall
  bales: { r: 0.65, len: 1.2, from: 1.5, n: 7, off: 4.2 }
};

/** The hall's walls, turned outward, with their names: west, north, east (the open side), south */
export function hallWalls() {
  const R = outwardRing(STALL.hall);
  const out = [];
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    const name = Math.abs(F.n[0]) > Math.abs(F.n[1]) ? (F.n[0] > 0 ? 'east' : 'west') : (F.n[1] > 0 ? 'south' : 'north');
    out.push(Object.assign(F, { name }));
  }
  return out;
}

// the roof's frame: u along the eaves (from the south-west corner to the north-west), v across (west to east)
const H = STALL.hall;
const U = (() => { const d = [H[1][0] - H[0][0], H[1][1] - H[0][1]], l = Math.hypot(...d); return [d[0] / l, d[1] / l, l]; })();
const V = (() => { const d = [H[3][0] - H[0][0], H[3][1] - H[0][1]], l = Math.hypot(...d); return [d[0] / l, d[1] / l, l]; })();
export const ROOF_FRAME = { origin: H[0], u: [U[0], U[1]], v: [V[0], V[1]], length: U[2], width: V[2] };

/** The roof's height (its top) over a point of the plan: the survey's plane */
export function roofAt(x, z) {
  const t = ((x - H[0][0]) * V[0] + (z - H[0][1]) * V[1]) / V[2];
  return STALL.low + (STALL.high - STALL.low) * t;
}
/** A point of the roof's frame (a along the eaves, b across from the west) in the plan */
export const roofPoint = (a, b) => [H[0][0] + U[0] * a + V[0] * b, H[0][1] + U[1] * a + V[1] * b];

/** The roof's corners out over the walls: [x, y, z] × 4 (south-west, north-west, north-east, south-east) */
export function roofCorners() {
  const { over } = STALL, L = U[2], W = V[2];
  return [[-over.ends, -over.west], [L + over.ends, -over.west], [L + over.ends, W + over.east], [-over.ends, W + over.east]]
    .map(([a, b]) => { const [x, z] = roofPoint(a, b); return [x, roofAt(x, z), z]; });
}

/** The bales' centres: [x, y-over-ground offset, z] and their axis along the eastern wall */
export function bales() {
  const E = hallWalls().find((w) => w.name === 'east'), B = STALL.bales, out = [];
  // (from the south end: the east wall runs from its south end to its north end or the other way)
  const south = onWall(E, 0)[1] > onWall(E, E.len)[1] ? 0 : E.len, dir = south === 0 ? 1 : -1;
  for (let k = 0; k < B.n; k++) {
    const s = south + dir * (B.from + k * (B.len + 0.05));
    out.push({ c: onWall(E, s, B.off), layer: 0 }, { c: onWall(E, s, B.off + 2 * B.r + 0.05), layer: 0 });
    if (k < B.n - 1) { const s2 = s + dir * (B.len + 0.05) / 2; out.push({ c: onWall(E, s2, B.off + B.r + 0.02), layer: 1 }); }
  }
  return { list: out, axis: E.u };
}

/** The camera spots of the photographs (from the meadow east of it) */
export const VIEWS = {
  photo5234: [1582, 8.1, -324.5, 1478, 9, -360],
  near: [1530, 5.6, -335, 1480, 6, -360]
};
