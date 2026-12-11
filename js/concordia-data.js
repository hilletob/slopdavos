// The Hotel Concordia (Promenade, 7260 Davos Dorf; js/concordia.js): its volumes, the floors' grid, the fronts with
// their windows, the name over the first floor, the entrance, the balconies on the south face, the low hipped roof on
// its dark eaves. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1751/1018, batch 21: the hotel, its low wing round the north and east and the
// annex at its south-east corner): the roofs' outlines and heights below are its flat roofs, each a prism down to the
// ground; heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js). The Promenade runs past the west front
// at y 3.4–3.9; the ground falls to y 0–1 at the east side. OpenStreetMap's footprint is w126895457. The look after
// photographs from the web: the west front on the Promenade from over the street (the salmon-pink roughcast, the
// light blue-grey corner pilasters with their stencilled panels, white surrounds round dark brown windows, four to a
// floor, "HOTEL CONCORDIA" between two rows of three stars on a white band over the first floor, the entrance under a
// flat canopy, the low wing at the north end, the stack of balconies round the south-west corner), the same from the
// Promenade south-west of it (the south face's three floors of balconies on dark timber posts, glazed at their west
// end, the glazed ground floor under them), a drone's view from the south (the balconies across the south face, the
// shallow hipped roof with its flat top) and one along the south face under the eaves (the frieze: white, blue
// pennants, the dark timber eaves over it, the cut-board balusters). The east side and the wings' backs are guessed.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const CONCORDIA = {
  // swissBUILDINGS3D's building (its centre): left out of the streamed tiles
  exclude: { x: 552.6, z: -964.4, r: 3 },
  osm: 'w126895457',
  // The floors' grid: a floor's foot at every multiple of `storey` from `line` (the top floor's top, where the frieze
  // starts): the basement on the east side at 0.2, the ground floor on the Promenade's level at 3.95, the first floor
  // at 7.7, the top floor at 15.2
  storey: 3.75,
  line: 18.95,
  ground: 3.95, // the ground floor's foot (the Promenade's door)
  base: -2, // how far down the walls reach (under the ground)
  bay: 3.1, // a window's bay along a wall
  win: { lo: 1.0, hi: 2.6, half: 0.55 }, // a window in its storey: sill and head (m over the floor's foot), half width
  // The volumes, each a flat roof at `top` over its outline (world x, z)
  parts: [
    // the hotel: four floors over the Promenade and a basement towards the valley, the frieze under its eaves
    { id: 'main', top: 20.47,
      ring: [[549.1, -975.5], [554.0, -974.2], [553.6, -972.5], [557.9, -971.3], [556.8, -967.1], [558.1, -966.8], [556.5, -960.6], [555.3, -960.9],
        [554.3, -957.1], [553.3, -957.4], [552.7, -955.3], [539.3, -958.9], [539.9, -960.9], [538.9, -961.2], [542.7, -975.1], [548.6, -973.5]] },
    // the low wing round the north and the east (the north end of the front on the Promenade: one floor and a parapet)
    { id: 'north-wing', top: 9.13,
      ring: [[558.0, -966.3], [563.7, -964.7], [566.1, -973.8], [546.8, -979.0], [546.7, -978.6], [544.3, -979.2], [543.2, -975.0], [548.6, -973.5],
        [549.1, -975.5], [554.0, -974.2], [553.6, -972.5], [557.9, -971.3], [556.8, -967.1], [558.1, -966.8]] },
    // the annex at the south-east corner, three floors towards the valley
    { id: 'south-wing', top: 10.62,
      ring: [[554.3, -957.1], [555.3, -960.9], [556.5, -960.6], [558.0, -966.3], [563.7, -964.7], [559.5, -949.5], [549.6, -952.1], [550.6, -955.9],
        [552.7, -955.3], [553.3, -957.4]] }
  ],
  // The fronts (a on the left for someone standing before the wall): the west front on the Promenade, four windows to a
  // floor (an even row: none on the middle), and the south face with the balconies
  fronts: {
    west: { a: [542.7, -975.1], b: [538.9, -961.2] },
    south: { a: [539.3, -958.9], b: [552.7, -955.3] },
    north: { a: [548.6, -973.5], b: [542.7, -975.1] }
  },
  // The name on its white band between the first and the second floor of the west front (m along it, heights)
  name: { s0: 1.0, s1: 13.4, y0: 10.85, y1: 12.1 },
  // The pilasters at the corners: `w` m wide, a panel a storey from the first floor up to the frieze; on the west and
  // the south front at both ends, on the north front's west piece over the wing
  pilaster: { w: 0.9, y0: 7.7, y1: 18.95, ends: [['west', 0], ['west', 1], ['south', 0], ['south', 1], ['north', 1]] },
  // The entrance in the west front's north half: the door `s` m off the middle, under a flat canopy
  entrance: { s: -3.1, w: 1.3, h: 2.5, canopy: { half: 0.75, out: 1.2, y: 6.6, thick: 0.18 }, step: 0.8 },
  // The balconies on the south face: from `from` to `to` m along it (the annex begins after), `out` m deep, at the
  // first, second and top floors' feet; glazed at the west end over `glazed` m; the rail `rail` m high
  balconies: { from: 0, to: 11.6, out: 1.5, floors: [7.7, 11.45, 15.2], glazed: 1.4, rail: 1.03 },
  // The south face's ground floor: glazed under the balconies (the winter garden), up to `top`
  garden: { top: 7.5 },
  // The roof: a shallow hip from the eaves round the main block (`over` m out on each side: west, east, north, south,
  // in the frame of the south face) `inset` m in up to its flat top
  roof: { eave: 20.47, fascia: 0.38, over: { w: 0.9, e: 0.9, n: 0.9, s: 1.75 }, inset: 3.0, top: 21.6 },
  // The frieze under the eaves on every wall of the main block
  frieze: { y0: 18.95, unit: 2.4 }
};

export const part = (id) => CONCORDIA.parts.find((p) => p.id === id);
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
/** Is a → b the front `key`? (either way round: 1, −1, or 0) */
export function frontOf(a, b) {
  for (const [key, f] of Object.entries(CONCORDIA.fronts)) {
    if (near(f.a, a) && near(f.b, b)) return { key, dir: 1 };
    if (near(f.a, b) && near(f.b, a)) return { key, dir: -1 };
  }
  return null;
}
export const frontFrame = (key) => wallFrame(CONCORDIA.fronts[key].a, CONCORDIA.fronts[key].b);

/**
 * The windows of a wall `len` m long (their middles, m along it): a bay every CONCORDIA.bay from the middle, where a
 * window with 0.4 m to spare fits; `even`: none on the middle, a pair half a bay each side of it (the west front).
 * The wall's material draws the same: js/concordia.js gives it uv (m from the middle, half a bay out on an even
 * wall's halves) and aHalf (half the length, half a bay more on an even wall)
 */
export function windowsAlong(len, even = false) {
  const { bay, win } = CONCORDIA, half = len / 2, out = [];
  if (len < 2.4) return out;
  for (let k = even ? 1 : 0; k < 20; k++) {
    const d = even ? k * bay - bay / 2 : k * bay;
    if (d + win.half + 0.4 > half) break;
    out.push(half + d);
    if (d > 0) out.push(half - d);
  }
  return out.sort((p, q) => p - q);
}
/** Is the wall a → b laid out as an even row? (the west front) */
export const isEven = (a, b) => frontOf(a, b)?.key === 'west';

/** The floors' feet over which a wall of a part has windows, from the ground along it (`groundHi`, its highest point):
 *  { from, to } (the windowed band; from = to: none) */
export function windowBand(p, groundHi) {
  const { storey: h, line, win } = CONCORDIA;
  // (the feet counted in whole floors from the line: line − k·h)
  let k = Math.floor((line - CONCORDIA.base) / h);
  while (line - k * h + win.lo - 0.1 < groundHi + 0.25) k--;
  let t = 0;
  while (line - t * h + win.hi + 0.3 > p.top && t < 20) t++;
  const from = line - k * h, to = Math.min(line - (t - 1) * h, p.top);
  return { from: Math.min(from, to), to };
}

/** The main block's eaves and the roof's flat top (world [x, z] rings, round the block; a frame along its south face) */
export function roofRings() {
  const F = frontFrame('south'), u = F.u, v = F.n; // u east along the south face, v south out of it
  const R = CONCORDIA.roof, ring = part('main').ring;
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [x, z] of ring) {
    const pu = x * u[0] + z * u[1], pv = x * v[0] + z * v[1];
    u0 = Math.min(u0, pu); u1 = Math.max(u1, pu); v0 = Math.min(v0, pv); v1 = Math.max(v1, pv);
  }
  const at = (pu, pv) => [pu * u[0] + pv * v[0], pu * u[1] + pv * v[1]];
  const rect = (a0, a1, b0, b1) => [at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1)];
  const e = [u0 - R.over.w, u1 + R.over.e, v0 - R.over.n, v1 + R.over.s];
  const i = R.inset;
  return { eaves: rect(...e), top: rect(e[0] + i, e[1] - i, e[2] + i, e[3] - i) };
}

/** The outlines the walls stand on at the ground (the player's walls, js/landmarks.js): the three volumes */
export const groundOutlines = () => CONCORDIA.parts.map((p) => p.ring);

/** The part of the hotel a point lies in (the highest roof over it), or null */
export function partAt(x, z) {
  let best = null;
  for (const p of CONCORDIA.parts) if (pointInRing(p.ring, x, z) && (!best || p.top > best.top)) best = p;
  return best;
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
