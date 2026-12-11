// The Berghotel Schatzalp (Schatzalp, 1861 m above Davos Platz; the sanatorium of 1900, Jugendstil; js/schatzalp.js):
// its volumes, the floors' grid, the long front towards the valley with its lying halls, the porches, the lettering
// and the flags. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1741/1015, batches 19 and 20): the roofs' outlines and heights below are its flat
// roofs, each a prism down to the ground, the outlines straightened where the survey jogged by a few decimetres;
// heights in the world frame (y = m a.s.l. − 1558). The terrace before the front lies at y 305.2–305.8, behind the
// hotel the ground at 306–306.8, at the east end 304.3–305; north of it the slope climbs, south of the terrace it falls
// to the valley. OpenStreetMap's footprint is w425943705. The look after the hotel's own photograph (autumn, from a
// drone over the meadow south of it, looking north: Davos lies on its right, to the east): the long front to the valley
// (south, the bigger z) in cream plaster, five floors, the four upper ones behind continuous lying halls (white slabs,
// slender white posts, white railings, tall doors behind them), an end pavilion at each end without them, arched
// windows on the ground floor, a white porch at each end of the middle part, the middle part's parapet a little higher
// with "BERGHOTEL SCHATZALP" on it, the attic floor over the middle set back on the roof, two flags. The north, east
// and west sides are on no photograph: windows in the same rhythm, guessed. The low red-roofed wings the photograph
// shows west and east of the hotel are not its survey's (the east one is the Solarium Ost, w117012354): left to the
// streamed tiles.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const SCHATZALP = {
  // swissBUILDINGS3D's two batches (their centres): left out of the streamed tiles
  exclude: [{ x: -1188.7, z: -586.4, r: 3 }, { x: -1163.4, z: -597.5, r: 3 }],
  osm: 'w425943705',
  storey: 3.6,
  // The floors' grid shared by every part: the ground floor's floor (a plinth over the terrace at 305.4), the top
  // floor's ceiling of the five-storey block (each part's `line` is a floor's top on this grid)
  foot: 305.9,
  line: 323.9,
  base: 302, // how far down the walls reach (under the terrace's east end)
  // The volumes, each a flat roof at `top` over its outline (world x, z); `line`: the top floor's ceiling;
  // `front`: its south wall is the long front's (built along it by js/schatzalp.js, not as the part's wall)
  parts: [
    { id: 'west', top: 324.67, line: 323.9, front: true,
      ring: [[-1242.3, -597.6], [-1242.9, -577.2], [-1212.0, -576.41], [-1211.9, -597.3]] },
    // the middle part: its front strip with the higher parapet and the lettering, the block behind, the attic floor
    // over its north half (on the north side the attic's wall rises from the ground, six floors)
    { id: 'centre-front', top: 325.63, line: 323.9, front: true,
      ring: [[-1212.0, -576.41], [-1175.8, -575.48], [-1175.6, -579.9], [-1211.9, -580.9]] },
    { id: 'centre', top: 324.67, line: 323.9,
      ring: [[-1211.9, -580.9], [-1175.6, -579.9], [-1175.3, -588.1], [-1211.7, -589.0]] },
    { id: 'attic', top: 327.6, line: 327.5,
      ring: [[-1211.7, -589.0], [-1175.3, -588.1], [-1175.1, -596.8], [-1211.9, -597.3]] },
    // the east half, its east wall with a round bay
    { id: 'east', top: 324.67, line: 323.9, front: true,
      ring: [[-1175.8, -575.48], [-1145.4, -574.7], [-1145.3, -578.9], [-1143.3, -579.3], [-1142.0, -580.7], [-1141.8, -583.8],
        [-1142.6, -584.9], [-1143.3, -585.5], [-1144.8, -585.6], [-1144.6, -594.6], [-1175.6, -595.4]] },
    // the low wing behind the east half (batch 20), two floors
    { id: 'rear', top: 314.4, line: 313.1,
      ring: [[-1181.1, -596.4], [-1175.6, -596.3], [-1175.7, -594.9], [-1146.0, -594.1], [-1145.7, -599.9], [-1181.0, -600.8]] },
    // the annex at the east end: two floors round the bay on the terrace, three behind it
    { id: 'annex-south', top: 314.45, line: 313.1,
      ring: [[-1145.4, -574.7], [-1136.3, -575.0], [-1136.3, -584.4], [-1141.0, -584.5], [-1140.9, -587.4], [-1144.8, -587.5], [-1144.8, -585.6],
        [-1143.3, -585.5], [-1142.6, -584.9], [-1141.8, -583.8], [-1142.0, -580.7], [-1143.3, -579.3], [-1145.3, -578.9]] },
    { id: 'annex-north', top: 317.19, line: 316.7,
      ring: [[-1141.0, -584.5], [-1135.1, -584.4], [-1134.7, -599.2], [-1146.3, -599.5], [-1146.3, -594.6], [-1144.6, -594.6], [-1144.8, -587.5], [-1140.9, -587.4]] }
  ],
  // The long front towards the valley: one straight wall from the south-west corner `a` to the south-east one `b`
  // (a on the left for someone standing before it), `bay` m a window's bay, laid out from its middle. `galleries`:
  // the lying halls over the four upper floors, `bays` bays in the middle of the front (an end pavilion each side of
  // them stays flush), the wall behind them `depth` m back; `centre`: the middle part's stretch (m along the front),
  // its parapet up to `top`
  front: {
    a: [-1242.9, -577.2], b: [-1145.4, -574.7], bay: 3.2,
    galleries: { bays: 25, depth: 2.4, rail: 1.0 },
    centre: { from: 30.91, to: 67.13, top: 325.63 },
    top: 324.67
  },
  // The two porches at the ends of the middle part: `at` bays from the front's middle to the porch's middle, `bays` wide,
  // `out` m before the front, up to the first floor (a balustrade round their roofs)
  porches: [{ at: -5.5, bays: 2, out: 3.0 }, { at: 5.5, bays: 2, out: 3.0 }],
  // The lettering on the middle part's parapet: `w` m wide, from y0 to y1
  name: { w: 20, y0: 324.22, y1: 325.32 },
  // The flags on the roof, m along the front and m behind it; the pole's height, the flag's side
  flags: { at: [29.4, 68.6], back: 1.6, pole: 6.5, side: 1.6 }
};

/** The long front's frame (wallFrame: u from the south-west to the south-east corner, n out to the south) */
export const frontFrame = () => wallFrame(SCHATZALP.front.a, SCHATZALP.front.b);
/** Metres along the front of a point (its projection onto the front's line), and metres before it */
export function frontAt(x, z) {
  const F = frontFrame(), dx = x - F.a[0], dz = z - F.a[1];
  return { s: dx * F.u[0] + dz * F.u[1], o: dx * F.n[0] + dz * F.n[1] };
}
/** The lying halls' stretch along the front: [from, to] m, on the edges of its bays */
export function galleryStretch() {
  const F = frontFrame(), mid = F.len / 2, h = SCHATZALP.front.galleries.bays / 2 * SCHATZALP.front.bay;
  return [mid - h, mid + h];
}
/** A porch's stretch along the front: [from, to] m */
export function porchStretch(p) {
  const F = frontFrame(), c = F.len / 2 + p.at * SCHATZALP.front.bay, h = p.bays / 2 * SCHATZALP.front.bay;
  return [c - h, c + h];
}
/** A porch's outline in the world (x, z) */
export function porchRing(p) {
  const F = frontFrame(), [s0, s1] = porchStretch(p);
  return [[s0, 0], [s1, 0], [s1, p.out], [s0, p.out]].map(([s, o]) => onWall(F, s, o));
}
/** Is the wall a → b on the long front (both ends on its line, facing the valley)? */
export function onFront(a, b) {
  const pa = frontAt(...a), pb = frontAt(...b), F = wallFrame(a, b), N = frontFrame().n;
  return Math.abs(pa.o) < 0.15 && Math.abs(pb.o) < 0.15 && F.n[0] * N[0] + F.n[1] * N[1] > 0.9;
}
/** The outlines the walls stand on at the ground (the player's walls, js/landmarks.js): the volumes and the porches */
export const groundOutlines = () => [...SCHATZALP.parts.map((p) => p.ring), ...SCHATZALP.porches.map(porchRing)];

/** The part of the hotel a point lies on (the highest roof over it), or null */
export function partAt(x, z) {
  let best = null;
  for (const p of SCHATZALP.parts) if (pointInRing(p.ring, x, z) && (!best || p.top > best.top)) best = p;
  return best;
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
