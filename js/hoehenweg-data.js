// The Parsennbahn's middle station Höhenweg (2219 m; both funicular sections meet here) with the Restaurant Höhenweg
// (js/hoehenweg.js): its volumes, the sun deck, the funicular's halls through the station, the outlines the player's
// walls stand on. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: the outlines are swissBUILDINGS3D's (tile 11/1745/1034), the heights swissSURFACE3D's (the laser survey of 2020,
// tools/surface.mjs): the buildings' model had every roof here 3.6 m too high, and two towers 14 m over the ground that are
// not there, a tiled roof and a level slab stand in their places (heights in the world frame, y = m a.s.l. − 1558).
// OpenStreetMap: w255948398 "Restaurant Höhenweg" (tagged a platform: the sun deck and the restaurant beside it), w255948396
// the station. The look: the roofs after swisstopo's aerial picture of 2025 (dark sheet on the restaurant, three chimneys,
// light sheet over the tracks' ends, grey tiles south and east of them); the south-east side after a photograph from the
// valley (white plaster with a row of small windows that climbs with the slope, the blue mouth of the lower section under
// its gable, the bay window at the south end, the glazed strip under the raised roof, dark timber in the north-east, the
// antenna mast free in the meadow); the sun deck after web photographs: one from its south part looking north along the
// restaurant's front (the deck's railing and flags on its north-west edge, the funicular's upper section climbing away
// behind), one before the restaurant's front looking east-north-east (the timber kiosk, the black board "Herzlich
// Willkommen · HÖHENWEG Bergrestaurant" over the door, the red timber storey), one from the deck's west corner (the red
// wing with its stair on the right, a timber hut on the left).
//
// The funicular: a hall along each track (stationHalls below), its width and height this station's own; nothing of the
// building stands in them (walls over them start above their ceilings), and the player's walls keep out of the cars' way.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const DECK = 660.9; // the sun deck's surface
export const FLOOR = 661.77; // the restaurant's floor behind the deck (five steps up)

export const HOEHENWEG = {
  osm: 'w255948398', // the restaurant and its deck
  station: 'w255948396', // the station (its walls are this module's colliders)
  shops: ['w255948398', 'n333760112'], // (js/shops-data.js: its own board over the door instead)
  // swissBUILDINGS3D's buildings (their centres): left out of the streamed tiles
  exclude: [{ x: -539.7, z: -2621.3, r: 3 }, { x: -512.6, z: -2626.7, r: 3 }, { x: -509.9, z: -2650.6, r: 3 }],
  // The volumes. `ring` [x, z] with a flat roof at `top`, or [x, z, y] each corner its roof's height (a sloped roof).
  // skin: 'timber' (the restaurant's red storey over the deck, concrete under it), 'concrete' (the deck's substructure, the
  // slab), 'plaster' (the station, white), 'dark' (its dark timber in the north-east). `windows: false`: closed walls (or
  // windows of their own: js/hoehenweg.js buildEast). The restaurant's east wall stands 2.8 m left of the upper section's
  // track (the hall's wall is at 2.7 m)
  parts: [
    { id: 'deck', skin: 'concrete', windows: false, top: DECK,
      ring: [[-541.4, -2612.9], [-549.7, -2633.8], [-576.6, -2622.3], [-560.5, -2604.7], [-546.3, -2610.7]] },
    { id: 'restaurant', skin: 'timber', top: 665.7,
      ring: [[-525.2, -2608.1], [-537.6, -2603.2], [-538.0, -2604.2], [-541.4, -2612.9], [-551.2, -2637.7], [-539.52, -2642.31]] },
    // the wing at the deck's south-east corner (the red building with the stair on the deck's photo)
    { id: 'wing', skin: 'timber', ring: [[-546.4, -2610.9, 666.1], [-542.9, -2602.2, 666.1], [-538.0, -2604.2, 665.6], [-541.4, -2612.9, 665.6]] },
    // the station round the platforms (its ring wraps the raised roof; the notch on the east is the tiled part's)
    { id: 'station', skin: 'plaster', top: 665.86,
      ring: [[-516.3, -2630.7], [-516.6, -2630.6], [-520.9, -2641.5], [-533.1, -2636.7], [-528.2, -2624.3], [-517.0, -2628.8], [-516.7, -2628.1],
        [-515.5, -2628.6], [-512.2, -2620.2], [-527.73, -2614.15], [-538.18, -2639.11], [-534.4, -2640.6], [-522.1, -2645.4], [-518.3, -2646.9],
        [-516.4, -2647.7], [-514.2, -2642.1], [-510.2, -2632.0], [-511.1, -2631.7], [-511.5, -2632.6]] },
    // the raised roof over the platforms' ends, rising north, glazed along its east side
    { id: 'hall-top', skin: 'plaster', windows: false, ring: [[-528.2, -2624.3, 667.8], [-516.0, -2629.2, 667.7], [-520.9, -2641.5, 671.2], [-533.1, -2636.7, 671.3]] },
    // the tiled roof south of it, falling to the south: over the lower section's track and the rooms west of it
    // (`closed`: the walls from or to these corners without windows: the strip over the passage's roof, the mouth's, the bay's)
    { id: 'south', skin: 'plaster', closed: [[-512.2, -2620.2], [-505.0, -2600.8], [-510.7, -2598.6], [-519.7, -2593.1], [-514.8, -2595.0]],
      ring: [[-527.73, -2614.15, 662.8], [-525.5, -2608.0, 661.3], [-519.7, -2593.1, 657.7], [-514.8, -2595.0, 657.4], [-515.9, -2597.8, 658.1],
        [-511.2, -2599.6, 657.8], [-510.7, -2598.6, 657.6], [-505.0, -2600.8, 657.3], [-512.2, -2620.2, 662.0]] },
    // the passage along its east side, lower, with the row of windows
    { id: 'entry', skin: 'plaster', windows: false, ring: [[-509.8, -2622.2, 661.7], [-502.4, -2603.4, 654.4], [-505.3, -2602.3, 654.4], [-512.5, -2621.1, 661.7]] },
    // the tiled part at the east corner, rising north
    { id: 'tower', skin: 'dark',
      ring: [[-514.3, -2619.3, 662.6], [-506.4, -2622.4, 662.6], [-510.9, -2633.9, 666.0], [-518.8, -2630.8, 666.0], [-517.6, -2627.7, 665.1],
        [-516.7, -2628.1, 665.1], [-515.5, -2628.6, 665.1], [-512.5, -2621.1, 662.9], [-512.2, -2620.2, 662.6]] },
    // the lean-to round the station's north-east corner, falling north (cut back 5.8 m right of the upper track)
    { id: 'lean-to', skin: 'dark',
      ring: [[-530.2, -2642.24, 665.6], [-522.1, -2645.4, 665.2], [-518.3, -2646.9, 665.0], [-516.4, -2647.7, 664.9], [-514.2, -2642.1, 664.6],
        [-511.3, -2643.2, 664.4], [-514.5, -2650.8, 665.0], [-517.3, -2649.8, 665.1], [-531.05, -2644.32, 665.7]] },
    // the level slab at the north-east corner (the model drew a tower of 15 m on it)
    { id: 'north-block', skin: 'concrete', windows: false, top: 661.3,
      ring: [[-500.5, -2649.6], [-512.1, -2645.2], [-514.5, -2650.8], [-517.3, -2649.9], [-519.0, -2649.2], [-519.3, -2649.9], [-502.9, -2656.0]] }
  ],
  // the light sheet over the tracks' ends, on the station's roof
  sheet: { ring: [[-531.6, -2624.3], [-528.3, -2624.5], [-516.9, -2629.0], [-515.6, -2628.5], [-512.3, -2620.3], [-527.6, -2614.3]], y: 665.92 },
  chimneys: [[-542.1, -2636.0], [-539.5, -2628.8], [-536.5, -2623.2]],
  // The skins' rows of windows: the first floor's foot (`org`), the storey, the window from `lo` to `hi` over its foot,
  // `bay` and the window's half width
  skins: {
    timber: { org: FLOOR, storey: 10, lo: 0.9, hi: 2.75, bay: 2.6, half: 0.85 },
    concrete: { org: 647.4, storey: 3.6, lo: 1.0, hi: 2.5, bay: 1.6, half: 0.68 },
    plaster: { org: 647.2, storey: 3.1, lo: 1.0, hi: 2.3, bay: 2.6, half: 0.62 },
    dark: { org: 659.3, storey: 2.9, lo: 0.9, hi: 1.9, bay: 3.2, half: 0.75 }
  },
  // The restaurant's front on the deck (from its north end, a → b south): the door with the board over it, the kiosk
  front: {
    a: [-551.2, -2637.7], b: [-541.4, -2612.9],
    clear: [6.4, 20.2], // no windows behind the door and the kiosk
    door: { s: 9.5, half: 0.6, h: 2.2 }, steps: { half: 1.3, out: 1.6, n: 5 },
    board: { s0: 7.0, s1: 12.1, y0: DECK + 2.75, y1: DECK + 4.3 },
    kiosk: { s0: 12.6, s1: 19.8, depth: 2.6, h: 3.0, hatch: [15.4, 19.4] }
  },
  // The deck's furniture: the timber hut by its west corner, the flagpoles along its north-west edge (m from its north
  // corner), the beer tables in rows square to the restaurant's front
  hut: { at: [-569.2, -2621.5], w: 3.2, d: 2.6, h: 2.7 },
  flags: { a: [-549.7, -2633.8], b: [-576.6, -2622.3], at: [5, 11, 17], in: 0.9, pole: 7.5, w: 1.9, h: 1.25, kinds: ['flagBlue', 'flagSwiss', 'flagBlue'] },
  tables: { from: 4.5, rowStep: 2.5, colStep: 3.1, length: 2.2, edge: 1.3 },
  // the antenna mast in the meadow, of the register of air navigation obstacles (js/air-obstacle-field.js: drawn here)
  mast: { at: [-499.2, -2642.8], h: 43 },
  // the lower section's mouth: m before the track's end where the hall begins, where the blue lining ends before the
  // building, and its half width; the halls' widths left and right of the tracks
  mouth: { hall: 37.6, out: 41.2, half: 2.5 }
};

/** A part by its id */
export const partById = (id) => HOEHENWEG.parts.find((p) => p.id === id);
/** A corner's roof height: its own, or the part's flat roof */
export const cornerTop = (part, q) => (q.length > 2 ? q[2] : part.top);
/** The lowest roof height of a part (what a neighbour's wall is sure to be hidden under) */
export const lowTop = (part) => Math.min(...part.ring.map((q) => cornerTop(part, q)));
export const highTop = (part) => Math.max(...part.ring.map((q) => cornerTop(part, q)));

/** The parts a point lies in */
export const partsAt = (x, z) => HOEHENWEG.parts.filter((p) => pointInRing(p.ring, x, z));

/**
 * The height up to which a wall of `part` is hidden at (x, z), a step out of it: by the highest other part (or a slit of
 * its own ring) whose outline holds that point; −Infinity where it stands free
 */
export function coveredTo(part, x, z) {
  let h = -Infinity;
  for (const p of HOEHENWEG.parts) if (pointInRing(p.ring, x, z)) h = Math.max(h, p.ring[0].length > 2 ? Math.max(lowTop(p), roofPlane(p)(x, z) - 0.2) : p.top);
  return h;
}
const planes = new Map();
/** A sloped part's roof as a plane through its corners (least squares): (x, z) → y */
export function roofPlane(part) {
  if (planes.has(part)) return planes.get(part);
  const pts = part.ring, n = pts.length;
  const mx = pts.reduce((s, q) => s + q[0], 0) / n, mz = pts.reduce((s, q) => s + q[1], 0) / n, my = pts.reduce((s, q) => s + cornerTop(part, q), 0) / n;
  let sxx = 0, sxz = 0, szz = 0, sxy = 0, szy = 0;
  for (const q of pts) { const dx = q[0] - mx, dz = q[1] - mz, dy = cornerTop(part, q) - my; sxx += dx * dx; sxz += dx * dz; szz += dz * dz; sxy += dx * dy; szy += dz * dy; }
  const det = sxx * szz - sxz * sxz || 1, a = (sxy * szz - szy * sxz) / det, b = (szy * sxx - sxy * sxz) / det;
  const f = (x, z) => my + a * (x - mx) + b * (z - mz);
  planes.set(part, f);
  return f;
}

/** The deck's outline ([x, z]) */
export const deckRing = () => partById('deck').ring;

/**
 * The outline the player's walls stand on at the ground for the restaurant (js/landmarks.js SURVEYED_FOOTPRINTS): the
 * deck, the wing and the restaurant as one ring; its east side on the upper hall's wall line (2.8 m left of the track)
 */
export function restaurantOutline() {
  return [[-525.45, -2608.0], [-537.6, -2603.2], [-538.0, -2604.2], [-542.9, -2602.2], [-546.4, -2610.9], [-560.5, -2604.7], [-576.6, -2622.3],
    [-549.7, -2633.8], [-551.2, -2637.7], [-539.52, -2642.31]];
}

// --- The funicular's halls ---------------------------------------------------------------------------------------------
export const HALL = { height: 5.0, beyond: 6 };

/**
 * The halls through the station along the two tracks (`lower`, `upper`: { id, pts } uphill): the lower section's mouth, its
 * hall on to 6 m past the track's end, the upper one's from 6 m before its foot to the station's north wall.
 * [{ line, pts, left, right, open0, open1 }] (open: where the hall runs on)
 */
export function stationHalls(lower, upper) {
  const cum = (p) => { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z)); return c; };
  const along = (p, from, to) => { // (past the track's ends: on in its direction and grade)
    const c = cum(p), at = (s) => { let i = c.findIndex((v) => v >= s); if (i < 1) i = s <= 0 ? 1 : p.length - 1; const t = (s - c[i - 1]) / (c[i] - c[i - 1]), A = p[i - 1], B = p[i]; return { x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t, z: A.z + (B.z - A.z) * t }; };
    return [at(from), ...p.filter((_, i) => c[i] > from + 0.3 && c[i] < to - 0.3).map(({ x, y, z }) => ({ x, y, z })), at(to)];
  };
  const L = cum(lower.pts).at(-1), M = HOEHENWEG.mouth, K = 8, step = (M.out - M.hall) / K;
  // (the mouth in short pieces, so that its boxes follow the grade under the lining's ceiling)
  const mouth = [...Array(K)].flatMap((_, k) => along(lower.pts, L - M.out + k * step, L - M.out + (k + 1) * step).slice(k ? 1 : 0));
  return [
    { line: lower.id, mouth: true, pts: mouth, left: M.half, right: M.half, height: 4.55, open0: true, open1: true },
    { line: lower.id, pts: along(lower.pts, L - M.hall, L + HALL.beyond), left: 2.7, right: 3.6, open0: true, open1: false },
    { line: upper.id, pts: along(upper.pts, -HALL.beyond, 25.5), left: 2.7, right: 5.4, open0: false, open1: true }
  ];
}

/** The boxes along the halls that stay free: { x, z (centre), ux, uz (along), hl, hw, y0, y1 } */
export function hallBoxes(halls) {
  const out = [];
  for (const { pts, left, right, height = HALL.height } of halls) {
    const o = (right - left) / 2;
    for (let k = 1; k < pts.length; k++) {
      const A = pts[k - 1], B = pts[k], L = Math.hypot(B.x - A.x, B.z - A.z) || 1, ux = (B.x - A.x) / L, uz = (B.z - A.z) / L;
      out.push({ x: (A.x + B.x) / 2 - uz * o, z: (A.z + B.z) / 2 + ux * o, ux, uz, hl: L / 2 + 0.05, hw: (left + right) / 2 + 0.05,
        y0: Math.min(A.y, B.y) - 1, y1: Math.max(A.y, B.y) + height + 0.05 });
    }
  }
  return out;
}

/** Does the segment (x0, z0)–(x1, z1) come within `m` m of the box's plan? (separating axes) */
export function segmentInBox(box, x0, z0, x1, z1, m = 0) {
  const loc = (x, z) => { const dx = x - box.x, dz = z - box.z; return [dx * box.ux + dz * box.uz, -dx * box.uz + dz * box.ux]; };
  const [a0, b0] = loc(x0, z0), [a1, b1] = loc(x1, z1), hl = box.hl + m, hw = box.hw + m;
  if (Math.max(a0, a1) < -hl || Math.min(a0, a1) > hl || Math.max(b0, b1) < -hw || Math.min(b0, b1) > hw) return false;
  const nx = -(b1 - b0), nz = a1 - a0, d = nx * a0 + nz * b0, r = Math.abs(nx) * hl + Math.abs(nz) * hw;
  return Math.abs(d) <= r;
}

/** Is the point inside the box (`m` m of margin taken off each side)? */
export function inBox(box, x, y, z, m = 0) {
  const dx = x - box.x, dz = z - box.z, a = dx * box.ux + dz * box.uz, b = -dx * box.uz + dz * box.ux;
  return Math.abs(a) < box.hl - m && Math.abs(b) < box.hw - m && y > box.y0 + m && y < box.y1 - m;
}

/** A wall's frame from p to q, turned so that its outside faces away from `ring` */
export function outFrame(p, q, ring) {
  const F = wallFrame(p, q), [x, z] = onWall(F, F.len / 2, 0.3);
  return pointInRing(ring, x, z) ? wallFrame(q, p) : F;
}

/** The front's stretches of wall: [{ from, to, windows }] (the door's and the kiosk's stretch closed) */
export function frontStretches(len) {
  const [c0, c1] = HOEHENWEG.front.clear;
  return [{ from: 0, to: c0, windows: true }, { from: c0, to: c1, windows: false }, { from: c1, to: len, windows: true }];
}

/** Is a → b the restaurant's front on the deck (either way)? */
export function isFront(a, b) {
  const { a: p, b: q } = HOEHENWEG.front, near = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1]) < 0.06;
  return (near(a, p) && near(b, q)) || (near(a, q) && near(b, p));
}

/** The beer tables' places on the deck: [{ x, z, ux, uz }] (the table's middle and its long axis, square to the front) */
export function tablePlaces() {
  const T = HOEHENWEG.tables, F = wallFrame(HOEHENWEG.front.a, HOEHENWEG.front.b), ring = deckRing(), H = HOEHENWEG.hut, K = HOEHENWEG.front.kiosk;
  const out = [];
  for (let s = 1.5; s < F.len + 30; s += T.rowStep) {
    for (let o = T.from; o < 40; o += T.colStep) {
      // (the long axis along the front's normal, out over the deck)
      const c = onWall(F, s, o + T.length / 2);
      const ends = [onWall(F, s - 0.9, o), onWall(F, s + 0.9, o), onWall(F, s - 0.9, o + T.length), onWall(F, s + 0.9, o + T.length)];
      if (!ends.every(([x, z]) => insideBy(ring, x, z, T.edge))) continue;
      if (Math.hypot(c[0] - H.at[0], c[1] - H.at[1]) < 4.2) continue;
      if (s > K.s0 - 1.5 && s < K.s1 + 1 && o < K.depth + 2) continue;
      out.push({ x: c[0], z: c[1], ux: F.n[0], uz: F.n[1] });
    }
  }
  return out;
}

/** Is (x, z) inside the ring and at least `m` m from its edges? */
export function insideBy(ring, x, z, m) {
  if (!pointInRing(ring, x, z)) return false;
  return ring.every((p, i) => segDist(p, ring[(i + 1) % ring.length], x, z) >= m);
}
/** The distance from (x, z) to the segment p–q */
export function segDist(p, q, x, z) {
  const dx = q[0] - p[0], dz = q[1] - p[1], L2 = dx * dx + dz * dz || 1e-9;
  const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / L2));
  return Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z);
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
