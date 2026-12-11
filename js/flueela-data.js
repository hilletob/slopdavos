// The Hotel Flüela (Bahnhofstrasse 5, 7260 Davos Dorf, across from the station; js/flueela.js): its volumes, the floors'
// grids (the warm ground and first floor under the band, the cream upper floors over it), the entrance with its canopy,
// steps and terrace on the street, the balconies. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1753/1024, batches 21, 8, 29, 25, 10, 2 and 9 of the hotel, and 19 and 13, which
// OpenStreetMap has in no building: 19 is the entrance's canopy over its steps, 13 the low restaurant wing on the hotel's
// south-west side), their flat roofs below, each a prism down to the ground; heights in the world frame (y = m a.s.l. −
// 1558, js/davos-frame.js). The street (Bahnhofstrasse) runs along the south-east front at y 1.3; the ground climbs to
// y 12 behind the hotel (north-west). OpenStreetMap's footprint is w117012166. The look after photographs of the hotel
// (its own and press pictures): the street front seen from the Bahnhofstrasse (south-east), by day, at dusk, at night and
// in winter, and from the south over the low corner wing (the long south-west side with its stacked balconies): pale
// cream plaster over a warm sand-coloured ground and first floor with arched windows, white-framed windows, dark iron
// balcony rails stacked in bays, a tower at the street front's north-east end a storey higher than the eaves, dark
// cornices, the timber canopy over the entrance and its steps, the low corner wing (two storeys) wrapping the front's
// south-west end. The north-west (uphill) and north-east sides are on no photograph and guessed: the same grids, plain.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const FLUEELA = {
  osm: 'w117012166',
  // swissBUILDINGS3D's buildings (their centres): left out of the streamed tiles (11/1753/1024: 29, 25, 21, 10, 9, 8, 2,
  // 19, 13)
  exclude: [
    { x: 829.1, z: -1627.4, r: 3 }, { x: 841.7, z: -1632.9, r: 3 }, { x: 856.9, z: -1612.0, r: 3 },
    { x: 819.2, z: -1614.3, r: 3 }, { x: 858.0, z: -1626.8, r: 3 }, { x: 840.2, z: -1617.4, r: 3 },
    { x: 842.3, z: -1604.1, r: 3 }, { x: 862.0, z: -1601.0, r: 3 }, { x: 828.8, z: -1602.6, r: 3 }
  ],
  base: -1.0, // how far down the walls reach (under the street)
  street: 1.3, // the Bahnhofstrasse's level before the front
  band: 14.1, // the seam between the warm lower floors and the cream upper ones (the corner wing's roof)
  bay: 2.7, // a window's bay along a wall
  // The floors: the upper ones 3.3 m, counted down from each part's `line` (its top floor's top); the lower ones (the
  // raised ground floor from y 3.6 and the first floor) 5.25 m, counted down from the band
  storey: { upper: 3.3, lower: 5.25 },
  // A window in its storey (m up from the storey's foot) and its half width
  win: { upper: { lo: 0.8, hi: 2.5, half: 0.55 }, lower: { lo: 1.4, hi: 4.2, half: 0.6 } },
  // The volumes, each a flat roof at `top` over its outline (world x, z); `line` the top floor's top (default top − 0.5).
  // style 'hotel': the warm lower floors under the band, the cream ones over it; 'annex': cream floors from the ground;
  // 'timber': a stone ground floor, dark boarding with windows over it
  parts: [
    // the street block (batch 21 without its tower): six floors over the Bahnhofstrasse
    { id: 'front', style: 'hotel', top: 27.79, line: 27.3,
      ring: [[840.8, -1607.9], [842.5, -1606.6], [841.2, -1604.9], [853.5, -1595.7], [866.5, -1613.0], [861.65, -1616.64], [866.5, -1623.1], [859.6, -1628.3], [850.3, -1615.9], [848.0, -1617.6]] },
    // the tower at the front's north-east end, 1.9 m before it, a storey over the eaves with a hipped roof (the photographs;
    // the survey has it flat at the block's eaves), its rows of windows a metre higher than the block's
    { id: 'tower', style: 'hotel', top: 30.0, line: 28.1, hip: 1.6,
      ring: [[861.65, -1616.64], [868.0, -1611.9], [872.9, -1618.3], [866.5, -1623.1]] },
    // the low corner wing (batch 2): two storeys round the front's south-west end, a skin 0.7 m before the front's first
    // 8.6 m and along the south-west side; its corner cut
    { id: 'wing', style: 'hotel', top: 14.1, line: 14.1,
      ring: [[853.5, -1595.7], [858.6, -1602.6], [859.2, -1602.2], [850.9, -1591.1], [848.4, -1591.0], [844.5, -1593.9], [845.3, -1594.8], [837.1, -1600.9],
        [838.0, -1602.1], [825.2, -1611.7], [829.2, -1617.0], [831.2, -1615.5], [830.8, -1615.0], [840.6, -1607.7], [840.8, -1607.9], [842.5, -1606.6], [841.2, -1604.9]] },
    // the middle wing behind the street block (batch 8)
    { id: 'middle', style: 'hotel', top: 25.63, ring: [[830.8, -1615.0], [839.8, -1626.9], [840.8, -1626.1], [849.5, -1619.6], [840.6, -1607.7]] },
    // the rear block up the slope (batch 29), its stair tower's head (the 41.9 m roof in its notch) and its north-east
    // corner (batch 25)
    { id: 'rear', style: 'hotel', top: 38.13,
      ring: [[827.9, -1615.7], [829.0, -1617.1], [831.2, -1615.5], [837.3, -1623.6], [833.8, -1626.3], [836.3, -1629.5], [839.8, -1626.9], [840.8, -1626.1],
        [841.0, -1626.0], [842.3, -1627.7], [826.9, -1639.3], [815.9, -1624.7]] },
    { id: 'stair', style: 'hotel', top: 41.91, ring: [[833.8, -1626.3], [836.3, -1629.5], [840.8, -1626.1], [838.4, -1622.8]] },
    { id: 'rear-east', style: 'hotel', top: 37.17, ring: [[841.1, -1639.6], [847.5, -1634.8], [842.3, -1627.7], [835.8, -1632.5]] },
    // the west wing on the uphill side (batch 10)
    { id: 'west-wing', style: 'hotel', top: 20.89,
      ring: [[827.9, -1615.7], [829.0, -1617.1], [829.2, -1617.0], [825.1, -1611.6], [826.0, -1611.1], [821.2, -1604.7], [809.2, -1613.7], [816.9, -1623.9]] },
    // the low annex on the north-east side towards the Gredighaus (batch 9)
    { id: 'annex', style: 'annex', top: 13.74,
      ring: [[848.0, -1617.6], [850.3, -1615.9], [859.6, -1628.3], [867.2, -1622.6], [874.8, -1632.7], [872.5, -1634.4], [871.4, -1632.9], [865.3, -1637.7],
        [850.7, -1632.7], [846.7, -1635.9], [846.5, -1635.6], [847.5, -1634.8], [841.0, -1626.0], [849.5, -1619.6]] },
    // the restaurant wing on the south-west side, down the slope (batch 13): stone under dark boarding
    { id: 'stube', style: 'timber', top: 14.38, stone: 9.0,
      ring: [[837.1, -1600.9], [837.6, -1600.5], [833.7, -1595.3], [830.5, -1597.8], [827.0, -1593.2], [819.5, -1598.8], [823.0, -1603.4], [821.2, -1604.7],
        [826.0, -1611.1], [825.1, -1611.6], [825.2, -1611.7], [838.0, -1602.1]] }
  ],
  // The entrance on the street front (the front block's wall a → b, facing south-east; s along it from a): the terrace at
  // the raised ground floor's level along the front and the wing, the steps up from the street to the door under the
  // canopy (batch 19's outline: the canopy over the terrace, the steps before it), the canopy's posts
  entrance: {
    a: [853.5, -1595.7], b: [866.5, -1613.0],
    floor: 3.6, // the raised ground floor
    terrace: { s0: -5.24, s1: 21.66, out: 3.3, wing: 0.68, tower: 1.88 },
    steps: { s0: 6.0, s1: 11.5, out: 9.3 },
    canopy: { s0: 3.8, s1: 14.1, out: 3.4, y0: 8.0, y1: 9.17, posts: [6.1, 11.4] },
    door: { s: 9.7, w: 2.6, h: 4.3 }, // (on a bay of the lower floors' grid: the window there behind it)
    board: { w: 4.6, h: 0.72 } // the name on the canopy's edge
  },
  // The balconies: on a part's wall a → b, from–to m along it, `out` m deep, a slab at each of `floors` (y)
  balconies: [
    // the street front's middle bay, the four upper floors (the block's floors: 27.3 − k × 3.3)
    { part: 'front', a: [853.5, -1595.7], b: [866.5, -1613.0], from: 4.4, to: 12.2, out: 1.1, floors: [14.1, 17.4, 20.7, 24.0] },
    // the tower's front: the first floor and three upper floors (not the top one)
    { part: 'tower', a: [868.0, -1611.9], b: [872.9, -1618.3], from: 1.4, to: 6.7, out: 1.0, floors: [10.0, 14.9, 18.2, 21.5] },
    // the south-west side over the corner wing's roof: two stacks, three floors
    { part: 'front', a: [841.2, -1604.9], b: [853.5, -1595.7], from: 1.2, to: 6.8, out: 1.2, floors: [17.4, 20.7, 24.0] },
    { part: 'front', a: [841.2, -1604.9], b: [853.5, -1595.7], from: 8.6, to: 14.2, out: 1.2, floors: [17.4, 20.7, 24.0] }
  ]
};

export const part = (id) => FLUEELA.parts.find((p) => p.id === id);
/** A part's top floor's top */
export const lineOf = (p) => p.line ?? p.top - 0.5;

/** The part of the hotel a point lies in (the highest roof over it), or null */
export function partAt(x, z) {
  let best = null;
  for (const p of FLUEELA.parts) if (pointInRing(p.ring, x, z) && (!best || p.top > best.top)) best = p;
  return best;
}

/**
 * A part's wall cut into stretches by what stands before it: [{ from, to, cover }], `cover` the highest roof of another
 * part half a metre out of the wall (−Infinity: open to the ground). The wall shows from max(base, cover) up to its top
 */
export function coverAlong(p, F, step = 0.5) {
  const n = Math.max(1, Math.round(F.len / step)), d = F.len / n, out = [];
  for (let i = 0; i < n; i++) {
    const [x, z] = onWall(F, (i + 0.5) * d, 0.5);
    let cover = -Infinity;
    for (const q of FLUEELA.parts) if (q !== p && q.top > cover && pointInRing(q.ring, x, z)) cover = q.top;
    const last = out[out.length - 1];
    if (last && last.cover === cover) last.to = (i + 1) * d;
    else out.push({ from: i * d, to: (i + 1) * d, cover });
  }
  return out;
}

/** The lowest storey foot of a grid (its top floor's top `line`, `storey` high) whose window (`lo` over its foot) clears `y` */
export function firstStorey(line, storey, lo, y) {
  // (the storeys' feet lie at line − k × storey, k ≥ 1; `line` itself when none clears it)
  return line - Math.max(0, Math.floor((line + lo - y) / storey + 1e-9)) * storey;
}

/** The outlines the walls stand on at the ground: every part's (the canopy and the steps stand free) */
export const groundRings = () => FLUEELA.parts.map((p) => p.ring);

/** The entrance's frame on the street front */
export const entranceFrame = () => wallFrame(FLUEELA.entrance.a, FLUEELA.entrance.b);

/**
 * The door's place along the street front (m from its south-west end): the lower floors' bay nearest the middle of the
 * steps, as the wall's grid lays its bays out from the middle of the open stretch there (the window of that bay behind
 * the door)
 */
export function doorAt() {
  const E = FLUEELA.entrance, F = entranceFrame(), want = (E.steps.s0 + E.steps.s1) / 2;
  const st = coverAlong(part('front'), F).find((t) => t.from <= want && t.to >= want);
  const mid = (st.from + st.to) / 2;
  return mid + Math.round((want - mid) / FLUEELA.bay) * FLUEELA.bay;
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
