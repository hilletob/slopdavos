// The AO Foundation's research institute on the Clavadelerstrasse (Davos Platz; js/ao-foundation.js): its outline, the
// two roof planes over it, the floors' grid, the walls cut into bays with and without windows, the glazed stair towers
// in the notches, the entrance with the oriel over it, the "AO" on the north gable, the dormers and chimneys. Pure data
// and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1741/990, batch 2, one building of 21.8 m from its floor to the ridge): a single
// ridge at y −4.4 running 87.6 m from the north corner to the south corner, and a staggered outline under it, the
// wings reaching out on both sides so that their walls climb under the roof planes (eaves at −17.4 at the wings' tips,
// −6.4 to −7.3 in the notches between them). The east plane falls 0.895 m a metre, the west plane 0.752; the walls are
// the outline at y −26.2, as the survey draws them (OpenStreetMap's footprint, w127946878, stands up to 1.1 m off them).
// Heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js). The meadow on the west lies at −26.0 to −26.2,
// the road and the car park on the east at −22.0 to −23.4: a storey of the east side is in the slope.
// The look after web photographs (reference only): the west side from the meadow (the row of half gables in dark
// weathered boards, the light plinth, the windows in rows of green frames, the glazed stair towers in the notches,
// the triangular dormers in the slate roof, "AO" on the north gable beside the top row of windows), the north end
// from the air in winter (the corner under the ridge's end, "AO" on its west face), the south end from the air in
// summer (the corner over the entrance, the timber oriel over the door between two white posts, the light ground
// floor). The east side's faces are guessed after the west's (one winter photograph from the east shows the same rows
// of gables and a glazed tower).
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const STOREY = 3.0;
// A window in its storey (m up from the floor's foot), its half width; the bays along a wall (from its middle)
export const WIN = { lo: 0.95, hi: 2.25, half: 0.52 };
export const BAY = 1.4;

export const AO_FOUNDATION = {
  // swissBUILDINGS3D's building (its centre): left out of the streamed tiles
  exclude: { x: -1135.5, z: 2093.1, r: 3 },
  osm: 'w127946878',
  base: -27.0, // how far down the walls reach (under the meadow)
  floor: -26.2, // the ground floor's foot on the meadow side: the floors' grid counts up from it
  plinth: -23.2, // the light plinth's top (the ground floor's ceiling); on the road side over the ground at least
  maxFloor: 3, // windows in the ground floor and three more; over them the gables are closed boards
  roofT: 0.3, // the roof's thickness: the walls end at its soffit
  overhang: 0.8, // the eaves out from the walls
  // The outline at the ground (world x, z), clockwise seen from above (the outside on wallFrame's n): from the south
  // corner under the ridge's end up the east side to the north corner, then down the west side
  ring: [
    [-1156.4, 2131.4], [-1144.5, 2128.1], [-1143.5, 2126.5], [-1146.3, 2117.5], [-1144.2, 2113.9], [-1127.7, 2109.3],
    [-1124.9, 2104.4], [-1129.3, 2088.5], [-1127.3, 2084.0], [-1111.2, 2079.7], [-1107.9, 2073.6], [-1113.9, 2054.8],
    [-1125.7, 2058.4], [-1126.5, 2060.9], [-1125.0, 2065.1], [-1125.6, 2068.8], [-1144.0, 2074.7], [-1145.9, 2078.5],
    [-1141.2, 2096.1], [-1142.6, 2100.0], [-1162.1, 2105.6], [-1163.4, 2107.8]
  ],
  // The ridge from the north corner (ring[11]) to the south corner (ring[0]), its height; the planes' fall per metre
  ridge: { n: 11, s: 0, y: -4.4 },
  fall: { east: 0.895, west: 0.752 },
  // The notches' walls carrying the glazed stair towers (ring indices: the wall from ring[i] to ring[i + 1])
  glazed: [3, 7, 14, 18],
  // The glass in a tower's wall: in from its ends, under its top
  glass: { inset: 0.6, below: 0.6 },
  // Stretches kept free of windows: the wall, from–to m along it, the floors
  clear: [
    { wall: 0, from: 0, to: 5.2, floors: [0, 1, 2, 3] }, // the entrance and the oriel over it
    { wall: 11, from: 0.3, to: 3.9, floors: [3] } // the "AO" beside the top row of windows
  ],
  // "AO" on the north gable's west face (the wall ring[11] → ring[12]): m along it, its foot and top
  lettering: { wall: 11, from: 0.8, to: 3.4, y0: -16.35, y1: -15.05 },
  // The entrance in the south corner (the wall ring[0] → ring[1], facing south-south-east): the door, the oriel of
  // boards over it on the first to third floors, the two white posts under the oriel's front
  entrance: {
    wall: 0, door: [1.6, 3.6], doorH: 2.5,
    oriel: { from: 0.35, to: 4.85, out: 0.75, y0: -23.0, y1: -14.6 },
    posts: [0.55, 4.65], post: 0.09
  },
  // The dormers: small triangular fronts on both planes, m out from the ridge; along it from–to every `every` m
  dormers: { rows: [{ side: 'east', d: 5.5 }, { side: 'east', d: 9.5 }, { side: 'west', d: 6.5 }, { side: 'west', d: 11.0 }], from: 9, every: 4.4, w: 1.5, h: 1.25, margin: 2.2 },
  // The chimneys: m along the ridge from its north end, m out from it (+ west), their side and height over the ridge
  chimneys: [[14, 1.6], [27, -1.8], [44, 1.4], [58, -1.6], [72, 1.7]],
  chimney: { side: 0.85, over: 1.1 }
};

const A = AO_FOUNDATION;
const RN = A.ring[A.ridge.n], RS = A.ring[A.ridge.s];
/** The ridge's frame: from its north end, u along it (towards the south end), n towards the west plane */
export const RIDGE = (() => { const F = wallFrame(RN, RS); return { ...F, n: [-F.u[1], F.u[0]] }; })();
/** Metres out from the ridge's line: + on the west plane, − on the east */
export const across = (x, z) => (x - RN[0]) * RIDGE.n[0] + (z - RN[1]) * RIDGE.n[1];
/** Metres along the ridge from its north end */
export const along = (x, z) => (x - RN[0]) * RIDGE.u[0] + (z - RN[1]) * RIDGE.u[1];
/** The roof's top over a point (the plane on its side of the ridge) */
export function roofY(x, z) {
  const d = across(x, z);
  return A.ridge.y - Math.abs(d) * (d >= 0 ? A.fall.west : A.fall.east);
}
/** A point d m out from the ridge (+ west), t m along it */
export const fromRidge = (t, d) => [RN[0] + RIDGE.u[0] * t + RIDGE.n[0] * d, RN[1] + RIDGE.u[1] * t + RIDGE.n[1] * d];

/** The floors' lines: floor f's foot */
export const floorLine = (f) => A.floor + f * STOREY;

/** The walls: { i, a, b, F, top0, top1 } (the tops at the soffit, at a and at b) */
export function walls() {
  const ring = outwardRing(A.ring);
  return ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length];
    return { i, a, b, F: wallFrame(a, b), top0: roofY(...a) - A.roofT, top1: roofY(...b) - A.roofT };
  });
}
/** A wall's top s m along it */
export const topAt = (w, s) => w.top0 + ((w.top1 - w.top0) * s) / w.F.len;

/** The outline the player's walls stand on (js/landmarks.js SURVEYED_FOOTPRINTS): the one ring at the ground */
export const groundOutlines = () => [A.ring.map((p) => [...p])];

/** Is a bay a gap between the windows' groups? (k: the bay's number from the wall's middle) */
export const gapBay = (k) => ((k % 5) + 5) % 5 === 4;

/**
 * A wall cut into its pieces, given the highest ground along it (`hi`) and that before it (`groundAt(s)`): a list
 * of { skin: 'plaster' | 'timber' | 'glass', s0, s1, y0, y1a, y1b, windows } (y1a, y1b the piece's top at s0 and s1),
 * bottom to top in each column. The bays lie BAY apart from the wall's middle; a bay keeps its windows where the
 * whole window fits under the wall's top, over the ground and under the plinth's line, and no stretch is kept clear.
 */
export function wallPieces(w, hi, groundAt = () => hi) {
  const { F } = w, len = F.len, out = [];
  const top = (s) => topAt(w, s);
  // the ground's highest point under a stretch; the plinth's top over it (over the meadow the ground floor's ceiling,
  // stepping up with the slope on the road side)
  const groundUnder = (s0, s1) => { let g = -Infinity; for (let i = 0, n = Math.ceil((s1 - s0) / 0.7); i <= n; i++) g = Math.max(g, groundAt(s0 + ((s1 - s0) * i) / n)); return g; };
  const plinthOver = (g) => Math.max(A.plinth, g + 0.35);
  // a column from s0 to s1 closed from the base to its top
  const closed = (s0, s1, skin = 'timber') => {
    const plinth = plinthOver(skin === 'plaster' ? hi : groundUnder(s0, s1));
    out.push({ skin: 'plaster', s0, s1, y0: A.base, y1a: plinth, y1b: plinth, windows: false });
    out.push({ skin, s0, s1, y0: plinth, y1a: top(s0), y1b: top(s1), windows: false });
  };
  // The towers' walls: plaster piers, the glass between them
  if (A.glazed.includes(w.i)) {
    const g0 = A.glass.inset, g1 = len - A.glass.inset;
    const gy0 = Math.max(hi + 0.25, A.floor + 0.2), gy1 = Math.min(w.top0, w.top1) - A.glass.below;
    closed(0, g0, 'plaster');
    out.push({ skin: 'plaster', s0: g0, s1: g1, y0: A.base, y1a: gy0, y1b: gy0, windows: false });
    out.push({ skin: 'glass', s0: g0, s1: g1, y0: gy0, y1a: gy1, y1b: gy1, windows: false });
    out.push({ skin: 'plaster', s0: g0, s1: g1, y0: gy1, y1a: top(g0), y1b: top(g1), windows: false });
    closed(g1, len, 'plaster');
    return out;
  }
  const clear = A.clear.filter((c) => c.wall === w.i);
  // the bays whose column fits in the wall, a margin at each end
  const kMax = Math.floor((len / 2 - 0.45) / BAY - 0.5);
  let at = 0;
  for (let k = -kMax; k <= kMax; k++) {
    const s0 = len / 2 + (k - 0.5) * BAY, s1 = s0 + BAY;
    const ground = groundUnder(s0, s1), plinth = plinthOver(ground);
    const minTop = Math.min(top(s0), top(s1));
    const floors = [];
    if (!gapBay(k)) {
      for (let f = 0; f <= A.maxFloor; f++) {
        const L = floorLine(f);
        if (L + WIN.hi + 0.45 > minTop) break;
        if (L + WIN.lo < ground + 0.3) continue;
        if (f === 0 ? L + WIN.hi + 0.2 > plinth : L + WIN.lo < plinth + 0.1) continue;
        if (clear.some((c) => c.floors.includes(f) && s1 > c.from && s0 < c.to)) continue;
        floors.push(f);
      }
    }
    if (!floors.length) continue;
    if (s0 > at + 0.01) closed(at, s0);
    // the plaster: the ground floor's window if it has one
    if (floors[0] === 0) {
      out.push({ skin: 'plaster', s0, s1, y0: A.base, y1a: A.floor, y1b: A.floor, windows: false });
      out.push({ skin: 'plaster', s0, s1, y0: A.floor, y1a: plinth, y1b: plinth, windows: true });
    } else out.push({ skin: 'plaster', s0, s1, y0: A.base, y1a: plinth, y1b: plinth, windows: false });
    // the boards: floor by floor up to the last window, then closed to the top
    let y = plinth;
    for (const f of floors.filter((f) => f > 0)) {
      const L = floorLine(f);
      if (L > y + 0.01) { out.push({ skin: 'timber', s0, s1, y0: y, y1a: L, y1b: L, windows: false }); y = L; }
      const y1 = L + WIN.hi + 0.3;
      out.push({ skin: 'timber', s0, s1, y0: y, y1a: y1, y1b: y1, windows: true });
      y = y1;
    }
    out.push({ skin: 'timber', s0, s1, y0: y, y1a: top(s0), y1b: top(s1), windows: false });
    at = s1;
  }
  if (len > at + 0.01) closed(at, len);
  return out;
}

/** The dormers' spots: { t, d, side } (t along the ridge, d out from it, + west), each well inside the outline */
export function dormerSpots() {
  const D = A.dormers, out = [];
  for (const row of D.rows) {
    const d = row.side === 'west' ? row.d : -row.d;
    for (let t = D.from + (row.d > 8 ? D.every / 2 : 0); t < RIDGE.len - D.from; t += D.every) {
      // the dormer's corners and the back of its ridge
      const back = D.h / (row.side === 'west' ? A.fall.west : A.fall.east);
      const pts = [fromRidge(t - D.w / 2, d), fromRidge(t + D.w / 2, d), fromRidge(t, d - Math.sign(d) * back)];
      if (pts.every((p) => pointInRing(A.ring, ...p) && distToRing(A.ring, ...p) > D.margin)) out.push({ t, d, side: row.side });
    }
  }
  return out;
}

/** The distance from a point to a ring's edges */
export function distToRing(ring, x, z) {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return best;
}

/** A ring pushed out by d (each wall's line moved out, the corners where the lines meet) */
export function offsetRing(ring, d) {
  const n = ring.length, R = outwardRing(ring);
  const line = (i) => { const F = wallFrame(R[i], R[(i + 1) % n]); return { p: onWall(F, 0, d), u: F.u }; };
  return R.map((q, i) => {
    const L0 = line((i - 1 + n) % n), L1 = line(i);
    const det = L0.u[0] * -L1.u[1] - L0.u[1] * -L1.u[0];
    if (Math.abs(det) < 1e-3) return onWall(wallFrame(R[i], R[(i + 1) % n]), 0, d);
    const rx = L1.p[0] - L0.p[0], rz = L1.p[1] - L0.p[1];
    const t = (rx * -L1.u[1] - rz * -L1.u[0]) / det;
    return [L0.p[0] + L0.u[0] * t, L0.p[1] + L0.u[1] * t];
  });
}

/**
 * The roof's two planes as outlines over the plan: the eaves (the outline pushed out by the overhang) on each side,
 * closed by the ridge, which runs the overhang on past both corners
 */
export function roofOutlines() {
  const O = offsetRing(A.ring, A.overhang), ext = A.overhang * 1.35;
  const north = fromRidge(-ext, 0), south = fromRidge(RIDGE.len + ext, 0);
  const n = A.ridge.n, m = A.ring.length;
  // (east: the corners after the south one up to before the north one; west: after the north one round to the south)
  const east = [south, ...O.slice(A.ridge.s + 1, n), north];
  const west = [north, ...O.slice(n + 1, m), south];
  return { east, west };
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
