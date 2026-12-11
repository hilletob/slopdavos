// The AlpenGold Hotel (Davos Dorf, ex InterContinental Davos, 2013; js/alpengold.js), the "golden egg": its shell as a
// surface of revolution over the surveyed plan, the floors' grid, the glazed storey under it with its V-shaped columns,
// the entrance on the drive, the plant on its crown, the terraces at its foot. Pure data and frame maths, shared by the
// browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1759/1027): batch 7 the shell (503 triangles: a prism up to y 60.5–66.5 over the
// plan below, then a crown sloping in over four rings to a roof zone at 82.8), batch 3 the core inside the shell's
// back (a block up to 54.9 hidden in it, and the lift's head poking out of the crown to 89.0), batches 0/5, 1/6, 2/8 the
// paved terraces at its foot (y 33–34.6) and the forecourt on the drive (39.1); batch 4 is the neighbour to the west
// (w213211570), not this one. Heights in the world frame (y = m a.s.l. − 1558). The ground: y 32.6–33.7 along the west
// and south-west (the valley side, where the glazed storey stands free), 37–39.6 round the north end and along the
// flat east back (the hillside and the drive), where the shell meets the ground. OpenStreetMap's footprint is
// w213211569. The look after five photographs (Wikimedia Commons, as InterContinental Davos, 2013–2015): the long west
// side from below and from across the valley, the south end from the south-west with the glazed storey, the white V
// columns and the grey podium, the egg from afar in winter, and at night (lit by a projection then, not built).
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const ALPENGOLD = {
  osm: 'w213211569',
  // swissBUILDINGS3D's batches (their centres): the shell, the core, the terraces, the forecourt
  exclude: [
    { x: 1782.0, z: -2027.3, r: 3 }, { x: 1792.4, z: -2033.8, r: 3 }, { x: 1751.1, z: -2032.1, r: 3 },
    { x: 1802.8, z: -2039.4, r: 3 }, { x: 1787.2, z: -1991.4, r: 3 }
  ],
  // The plan at the shell's widest (the survey's ring at y 60.5): long from the north-west to the south-east, the west
  // side convex, the east back flat along the hillside. Every ring of the shell is this one scaled towards `centre`
  centre: [1782.0, -2027.3],
  plan: [
    [1808.3, -2023.2], [1812.9, -2010.3], [1815.2, -1999.2], [1815.5, -1989.8], [1813.6, -1982.8], [1809.7, -1978.6],
    [1804.1, -1977.5], [1797.2, -1979.5], [1789.3, -1984.5], [1780.9, -1992.1], [1772.6, -2002.0], [1764.9, -2013.5],
    [1758.3, -2025.9], [1753.1, -2038.3], [1749.8, -2050.1], [1748.6, -2060.4], [1749.4, -2068.7], [1752.3, -2074.3],
    [1757.0, -2077.0], [1763.4, -2076.6], [1770.9, -2073.1], [1779.1, -2066.7], [1787.5, -2057.8], [1789.4, -2055.2]
  ],
  // The profile: the plan's scale at height y, an ellipse over the widest ring at y0 (`up` to where it would close,
  // fitted to the survey's crown rings at 66.5, 72, 77, 80.5 and 83: scale 0.97, 0.87, 0.71, 0.50, 0.30) and a flatter
  // one under it (`down`: the shell's foot tucked in some 1.5 m on the long sides, 3.5 m at the ends)
  profile: { y0: 60.8, up: 23.0, down: 61 },
  base: 33.0, // the glazed storey's floor on the valley side
  foot: 38.4, // the shell's foot, the glazed storey's ceiling
  storey: 3.4,
  storeys: 12, // the rooms' floors in the shell (the eleven rows of the long side and the one set back under the crown)
  roof: 82.8, // the roof zone on the crown (its railing round it)
  bays: 52, // the openings round each floor (some 4.8 m apart at the widest)
  segments: 104, // the shell's vertices round each ring (two a bay)
  // The glazed storey's glass and the V columns before it (the plan's scale; `arm`: a V's arms reach that many of the
  // plan's points either side of its foot). It stands free (the ground under the shell's foot by 1.2 m or more) from
  // the plan's point `free[0]` to `free[1]`: the west side's southern half and round the south end; elsewhere the shell
  // meets the ground, a plinth under its foot
  legs: { glass: 0.86, column: 0.895, every: 4, arm: 1.3, free: [35, 67] },
  // The entrance on the drive (guessed: no photograph shows the east back): on the flat back at `at`, under a canopy
  // with the name on its front, the forecourt before it
  entrance: { at: [1801.7, -2034.4], half: 3.8, height: 2.6, canopy: 3.4 },
  // On the crown: the lift's head (batch 3, 88–89), the chimney (the photographs: a white pipe south of the middle),
  // a small white plant room at the north end of the roof zone (the view from across the valley)
  liftHead: { ring: [[1787.4, -2029.3], [1789.9, -2030.2], [1792.5, -2025.5], [1789.0, -2026.1]], base: 80.6, top: 88.4 },
  chimney: { x: 1785.6, z: -2019.8, r: 0.38, top: 89.6 },
  plantRoom: { x: 1771.5, z: -2047.6, half: [2.2, 1.6], base: 80.0, top: 82.9 },
  // The paved terraces at the foot where the ground lies level (the south-west terrace, the forecourt on the drive)
  terraces: [
    [[1781.6, -1992.8], [1782.0, -1992.5], [1772.8, -1985.1], [1756.9, -2004.6], [1766.7, -2012.7], [1773.4, -2002.7], [1774.5, -2001.3]],
    [[1801.2, -2029.5], [1812.0, -2035.3], [1804.4, -2049.3], [1793.6, -2043.2], [1800.0, -2032.4]]
  ]
};

/** The plan's scale at height y (1 at the widest; 0 where the ellipse would close over the crown) */
export function scaleAt(y) {
  const P = ALPENGOLD.profile;
  const t = y >= P.y0 ? (y - P.y0) / P.up : (P.y0 - y) / P.down;
  return Math.sqrt(Math.max(0, 1 - t * t));
}

/** The floors' heights: the shell's rings, from its foot (0) to the top of the last floor (ALPENGOLD.storeys) */
export const floorY = (k) => ALPENGOLD.foot + k * ALPENGOLD.storey;

// The plan resampled: `segments` points evenly along it (outward: the outside on wallFrame's n), smoothed (the
// survey's corners are a polygon's; the shell is round)
let dense = null;
export function denseRing() {
  if (dense) return dense;
  const N = ALPENGOLD.segments;
  const resample = (ring) => {
    const L = [0];
    for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; L.push(L[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
    const total = L[ring.length], out = [];
    let j = 0;
    for (let k = 0; k < N; k++) {
      const s = (k / N) * total;
      while (L[j + 1] < s) j++;
      const p = ring[j], q = ring[(j + 1) % ring.length], f = (s - L[j]) / (L[j + 1] - L[j] || 1);
      out.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]);
    }
    return out;
  };
  let r = resample(outwardRing(ALPENGOLD.plan));
  for (let pass = 0; pass < 2; pass++) {
    r = r.map((p, i) => { const a = r[(i + N - 1) % N], b = r[(i + 1) % N]; return [0.25 * a[0] + 0.5 * p[0] + 0.25 * b[0], 0.25 * a[1] + 0.5 * p[1] + 0.25 * b[1]]; });
    r = resample(r);
  }
  dense = r;
  return r;
}

/** The plan's length round (m) */
export function planLength() {
  const r = denseRing();
  return r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0);
}

/** Point i of the plan scaled to `s` towards the centre: [x, z] */
export function planPoint(i, s) {
  const r = denseRing(), N = r.length, p = r[((i % N) + N) % N], [cx, cz] = ALPENGOLD.centre;
  return [cx + (p[0] - cx) * s, cz + (p[1] - cz) * s];
}

/** The shell's ring at height y */
export const shellRing = (y) => denseRing().map((_, i) => planPoint(i, scaleAt(y)));

/** Does the glazed storey stand free at the plan's point i (segment i: from point i to i + 1, both free)? */
export const freePoint = (i) => i >= ALPENGOLD.legs.free[0] && i <= ALPENGOLD.legs.free[1];
export const freeSegment = (i) => freePoint(i) && freePoint(i + 1);

/** A point between the plan's points (t fractional), scaled to s */
export function planAt(t, s) {
  const i = Math.floor(t), f = t - i, p = planPoint(i, s), q = planPoint(i + 1, s);
  return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
}

/**
 * The outline the player's walls stand on at the ground: the glazed storey's glass where it stands free, else the
 * shell where it meets the ground (the north end, the east back on the hillside), at a body's height over its foot
 * (the shell leans out a little up its lowest floor; the plinth under its foot stands some 0.3 m behind)
 */
export const wallScale = () => scaleAt(ALPENGOLD.foot + 2);
export function footprintRing() {
  const A = ALPENGOLD, wall = wallScale();
  return denseRing().map((_, i) => planPoint(i, freePoint(i) ? A.legs.glass : wall));
}

/**
 * The entrance's frame on the flat east back (wallFrame: u along it, n out, `a` on the left seen from the drive), the
 * shell's offset before the line at height y (negative: behind it)
 */
export function entranceFrame() {
  const E = ALPENGOLD.entrance, [cx, cz] = ALPENGOLD.centre;
  // (the back runs straight from the plan's first point to its last)
  const p = ALPENGOLD.plan[0], q = ALPENGOLD.plan[ALPENGOLD.plan.length - 1];
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
  let a = [E.at[0] - u[0] * E.half, E.at[1] - u[1] * E.half], b = [E.at[0] + u[0] * E.half, E.at[1] + u[1] * E.half];
  let F = wallFrame(a, b);
  if (F.n[0] * (E.at[0] - cx) + F.n[1] * (E.at[1] - cz) < 0) { [a, b] = [b, a]; F = wallFrame(a, b); }
  // (a point of the line scaled towards the centre moves (1 − s) of its distance along n: behind the line)
  const dn = F.n[0] * (E.at[0] - cx) + F.n[1] * (E.at[1] - cz);
  return { F, len: 2 * E.half, offset: (y) => -(1 - scaleAt(y)) * dn };
}

/** Is a point within the shell's widest plan (with `margin` m round it)? */
export function underShell(x, z, margin = 0) {
  const [cx, cz] = ALPENGOLD.centre;
  if (pointInRing(denseRing(), x, z)) return true;
  if (!margin) return false;
  // (scaled out by the margin at the point's distance)
  const d = Math.hypot(x - cx, z - cz);
  const k = d / (d + margin);
  return pointInRing(denseRing(), cx + (x - cx) * k, cz + (z - cz) * k);
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
