// The Parsennbahn's middle station Höhenweg (2219 m; both funicular sections meet here) with the Restaurant Höhenweg
// (js/hoehenweg.js): its volumes, the sun deck, the funicular's halls through the station, the outlines the player's
// walls stand on. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1745/1034): batch 3 holds the whole complex (75 × 58 m), batch 4 the tall block
// over the station's platforms (its roof rising north to 679.4), batch 2 the block at the station's north-east corner;
// the roofs' outlines and heights below are theirs, each a prism down to the ground (heights in the world frame,
// y = m a.s.l. − 1558). OpenStreetMap: w255948398 "Restaurant Höhenweg" (tagged a platform: the sun deck and the
// restaurant beside it), w255948396 the station (batches 2 and 4 stand on it, so they are the station's and rebuilt
// here). The look after web photographs of the sun deck: one from its south part looking north along the restaurant's
// front (the deck's railing and flags on its north-west edge, the funicular's upper section climbing away behind),
// one before the restaurant's front looking east-north-east (the timber kiosk, the black board "Herzlich Willkommen ·
// HÖHENWEG Bergrestaurant" over the door, the red timber storey, the antenna mast behind), one from the deck's west
// corner (the red wing with its stair on the right, a timber hut on the left). A fourth photo said to show the
// Höhenweg is the Weissfluhjoch's restaurant (its lettering says so).
//
// The funicular: js/bergbahnen.js (stationHalls) carves a hall through the station along each track (walls 2.7 m left
// and 5.4 m right of it, 6.2 m high) and lines it. hallPaths() below repeats that rule for the two sections ending
// here; nothing of this building stands in those halls (walls over them start above their ceilings), and the player's
// walls keep out of the cars' way.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const DECK = 664.53; // the sun deck's surface
export const FLOOR = 665.4; // the restaurant's floor behind the deck (five steps up)

export const HOEHENWEG = {
  osm: 'w255948398', // the restaurant and its deck
  station: 'w255948396', // the station (its walls are this module's colliders)
  shops: ['w255948398', 'n333760112'], // (js/shops-data.js: its own board over the door instead)
  // swissBUILDINGS3D's buildings (their centres): left out of the streamed tiles
  exclude: [{ x: -539.7, z: -2621.3, r: 3 }, { x: -512.6, z: -2626.7, r: 3 }, { x: -509.9, z: -2650.6, r: 3 }],
  // The volumes. `ring` [x, z] with a flat roof at `top`, or [x, z, y] each corner its roof's height (a sloped roof).
  // skin: 'timber' (the restaurant's red storey over the deck, concrete under it), 'concrete' (the station, the deck's
  // substructure), 'redclad' (the raised roof over the platforms). `windows: false`: closed walls. The restaurant's
  // east wall stands 2.8 m left of the upper section's track (the hall's wall is at 2.7 m): the survey's corner there
  // reached 2.0 m from the track, into the hall
  parts: [
    { id: 'deck', skin: 'concrete', windows: false, top: DECK,
      ring: [[-541.4, -2612.9], [-549.7, -2633.8], [-576.6, -2622.3], [-560.5, -2604.7], [-546.3, -2610.7]] },
    { id: 'restaurant', skin: 'timber', top: 669.26,
      ring: [[-525.2, -2608.1], [-537.6, -2603.2], [-538.0, -2604.2], [-541.4, -2612.9], [-551.2, -2637.7], [-539.52, -2642.31]] },
    // the wing at the deck's south-east corner (the red building with the stair on the deck's photo)
    { id: 'wing', skin: 'timber', ring: [[-546.4, -2610.9, 668.2], [-542.9, -2602.2, 668.2], [-538.0, -2604.2, 669.3], [-541.4, -2612.9, 669.3]] },
    // the station round the platforms (its ring wraps the raised roof; the notch on the east is the tall block's)
    { id: 'station', skin: 'concrete', top: 669.26,
      ring: [[-516.3, -2630.7], [-516.6, -2630.6], [-520.9, -2641.5], [-533.1, -2636.7], [-528.2, -2624.3], [-517.0, -2628.8], [-516.7, -2628.1],
        [-515.5, -2628.6], [-512.2, -2620.2], [-527.73, -2614.15], [-538.18, -2639.11], [-534.4, -2640.6], [-522.1, -2645.4], [-518.3, -2646.9],
        [-516.4, -2647.7], [-514.2, -2642.1], [-510.2, -2632.0], [-511.1, -2631.7], [-511.5, -2632.6]] },
    // the raised roof over the platforms' ends, rising north
    { id: 'hall-top', skin: 'redclad', ring: [[-528.2, -2624.3, 671.1], [-516.0, -2629.2, 671.1], [-520.9, -2641.5, 675.1], [-533.1, -2636.7, 675.1]] },
    // the low part south of it, over the lower section's track
    { id: 'south', skin: 'concrete', top: 665.4, ring: [[-525.2, -2608.1], [-527.73, -2614.15], [-518.3, -2617.8], [-511.2, -2599.6]] },
    { id: 'entry', skin: 'concrete',
      ring: [[-511.2, -2599.6, 660.8], [-510.7, -2598.6, 660.6], [-504.7, -2600.9, 660.6], [-505.3, -2602.3, 658.3], [-502.4, -2603.4, 658.3],
        [-509.8, -2622.2, 664.5], [-512.5, -2621.1, 664.5], [-512.2, -2620.2, 665.0], [-518.3, -2617.8, 665.0]] },
    // three low blocks west of where the lower section's track comes in
    { id: 'annex-1', skin: 'concrete', top: 662.1, ring: [[-511.2, -2599.6], [-525.2, -2608.1], [-515.9, -2597.8]] },
    { id: 'annex-2', skin: 'concrete', top: 664.3, ring: [[-525.2, -2608.1], [-525.5, -2608.0], [-519.7, -2593.1], [-515.9, -2597.8]] },
    { id: 'annex-3', skin: 'concrete', top: 661.59, ring: [[-514.8, -2595.0], [-519.7, -2593.1], [-515.9, -2597.8]] },
    // batch 4: the tall block over the lower section's platform, its roof rising north (the antenna mast on it)
    { id: 'tower', skin: 'concrete',
      ring: [[-514.3, -2619.3, 676.2], [-506.4, -2622.4, 676.2], [-510.9, -2633.9, 679.4], [-518.8, -2630.8, 679.4], [-517.6, -2627.7, 678.5],
        [-516.7, -2628.1, 678.5], [-515.5, -2628.6, 678.5], [-512.5, -2621.1, 676.4], [-512.2, -2620.2, 676.2]] },
    // the lean-to round the station's north-east corner, falling north (cut back 5.8 m right of the upper track, out of
    // its portal's way)
    { id: 'lean-to', skin: 'concrete',
      ring: [[-530.2, -2642.24, 669.3], [-522.1, -2645.4, 669.3], [-518.3, -2646.9, 669.3], [-516.4, -2647.7, 669.3], [-514.2, -2642.1, 669.3],
        [-511.3, -2643.2, 667.8], [-514.5, -2650.8, 667.8], [-517.3, -2649.8, 668.4], [-531.05, -2644.32, 668.4]] },
    // batch 2: the block at the north-east corner
    { id: 'north-block', skin: 'concrete', top: 676.84,
      ring: [[-500.5, -2649.6], [-512.1, -2645.2], [-514.5, -2650.8], [-517.3, -2649.9], [-519.0, -2649.2], [-519.3, -2649.9], [-502.9, -2656.0]] }
  ],
  // The skins' rows of windows: the first floor's foot (`org`), the storey, the window from `lo` to `hi` over its foot,
  // `bay` and the window's half width
  skins: {
    timber: { org: FLOOR, storey: 10, lo: 0.9, hi: 2.75, bay: 2.6, half: 0.85 },
    concrete: { org: 647.4, storey: 3.6, lo: 1.0, hi: 2.5, bay: 1.6, half: 0.68 },
    redclad: { org: 669.26, storey: 20, lo: 0.5, hi: 1.7, bay: 1.3, half: 0.52 }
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
  mast: { at: [-512.6, -2627.0], h: 21 }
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
  for (const p of HOEHENWEG.parts) if (pointInRing(p.ring, x, z)) h = Math.max(h, lowTop(p));
  return h;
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

// --- The funicular's halls, as js/bergbahnen.js stationHalls lays them --------------------------------------------------
export const HALL = { left: 2.7, right: 5.4, height: 6.2, out: 3, beyond: 6 };

/**
 * The halls through the station: for each line (`tracks`: { id, pts } in the uphill order) the stretch near its ends
 * inside a station's footprint (`inside(q)`), widened HALL.out samples, and on past a track's end HALL.beyond m.
 * [{ line, pts, open0, open1 }] (open: the portal's end, where the track runs out of the building)
 */
export function hallPaths(tracks, inside) {
  const halls = [];
  for (const { id, pts: p } of tracks) {
    const n = p.length, cum = [0];
    for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z));
    const ins = p.map((q, i) => (cum[i] < 80 || cum[n - 1] - cum[i] < 80) && inside(q));
    for (let a = 0; a < n; a++) {
      if (!ins[a] || (a > 0 && ins[a - 1])) continue;
      let b = a;
      while (b + 1 < n && ins[b + 1]) b++;
      const i0 = a === 0 ? 0 : Math.max(0, a - HALL.out), i1 = b === n - 1 ? n - 1 : Math.min(n - 1, b + HALL.out);
      const pts = p.slice(i0, i1 + 1).map((q) => ({ x: q.x, y: q.y, z: q.z }));
      const extend = (A, B, list) => {
        const h = Math.hypot(B.x - A.x, B.z - A.z) || 1, g = (B.y - A.y) / h;
        for (let d = 2; d <= HALL.beyond; d += 2) list.push({ x: B.x + (B.x - A.x) / h * d, y: B.y + g * d, z: B.z + (B.z - A.z) / h * d });
      };
      if (b === n - 1) extend(pts[pts.length - 2], pts[pts.length - 1], pts);
      if (a === 0) { const pre = []; extend(pts[1], pts[0], pre); pts.unshift(...pre.reverse()); }
      halls.push({ line: id, pts, open0: a !== 0, open1: b !== n - 1 });
    }
  }
  return halls;
}

/** The boxes js/bergbahnen.js carves along a hall: { x, z (centre), ux, uz (along), hl, hw, y0, y1 } */
export function hallBoxes(halls) {
  const out = [], o = (HALL.right - HALL.left) / 2;
  for (const { pts } of halls) {
    for (let k = 1; k < pts.length; k++) {
      const A = pts[k - 1], B = pts[k], L = Math.hypot(B.x - A.x, B.z - A.z) || 1, ux = (B.x - A.x) / L, uz = (B.z - A.z) / L;
      out.push({ x: (A.x + B.x) / 2 - uz * o, z: (A.z + B.z) / 2 + ux * o, ux, uz, hl: L / 2 + 0.05, hw: (HALL.left + HALL.right) / 2 + 0.05,
        y0: Math.min(A.y, B.y) - 1, y1: Math.max(A.y, B.y) + HALL.height + 0.05 });
    }
  }
  return out;
}

/** The portal frames at the halls' open ends, as boxes (js/bergbahnen.js hallGeometry: posts and lintel, 1 m deep) */
export function portalBoxes(halls) {
  const out = [];
  for (const { pts, open0, open1 } of halls) {
    for (const [i, open] of [[0, open0], [pts.length - 1, open1]]) {
      if (!open) continue;
      const q = pts[i], A = pts[Math.max(0, i - 1)], B = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(B.x - A.x, B.z - A.z) || 1;
      const ux = (B.x - A.x) / L, uz = (B.z - A.z) / L, sgn = i === 0 ? -1 : 1, mid = (HALL.right - HALL.left) / 2;
      // (centre 0.1 m out from the end, across from 0.7 m beyond the left wall to 0.7 m beyond the right one)
      out.push({ x: q.x + ux * 0.1 * sgn - uz * mid, z: q.z + uz * 0.1 * sgn + ux * mid, ux, uz, hl: 0.5, hw: (HALL.left + HALL.right) / 2 + 0.7,
        y0: q.y - 1.5, y1: q.y + HALL.height + 1.2 });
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
