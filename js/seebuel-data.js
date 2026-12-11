// The Hotel Seebüel at the north end of the Davosersee (js/seebuel.js): its volumes and roofs as surveyed, the floors'
// grids, which wall is plaster, timber or glass, the balconies, the café's terrace with its parasols, sails and banners,
// the entrance on the road. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1759/1039): batch 1 the chalet's main house under a broad gable roof whose ridge
// runs north–south (33.57; eaves 28.46 east and west, the gables south towards the lake and north towards the road),
// batch 2 its west wing under a ridge running east–west (32.69, its gable to the west), batch 4 the flat-roofed white
// parts (the café's curved pavilion and the "See Café" block before the chalet's south-east corner at 20.09, the
// four-storey annex between the chalet and the new wing at 23.50), batch 5 the new wing towards the north-east under a
// low gable (ridge 24.73, eaves 22.24) and batch 0 the low house beyond it (ridge 21.16; OSM w1528049839, a way of its
// own, which the photographs show as part of the hotel: the same red-brown boards as the wing, set 2 m back from its
// front). Heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js). The ground falls from 16–17 west of the
// chalet to 13 on the terrace south of it and 9–10 east of the wing; the road side (north) lies at 13.5–13.8.
// OpenStreetMap's footprint is w75576246; it stands up to 1.1 m off the surveyed walls.
//
// The look after the hotel's own and the tourist office's photographs (reference only): from the air over the meadow
// south of it (the chalet's south gable in warm grey plaster with its white-railed balconies and yellow awnings, the
// dark boards in the gable, the glazed pavilion with its timber posts and yellow awnings, the white blocks, the new
// wing's red-brown boards and balconies, the sails on the lawn), from the lake south-east of it and from the lake path
// east of it in winter (the wing's long front, the low red-brown house beyond), and the staff's picture at the
// entrance on the road (the red band "Seebüel Hotel · Café · See" over the doors in a cream wall). The north and west
// faces of the chalet and the wing's back are guessed from that one picture.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const SEEBUEL = {
  // swissBUILDINGS3D's buildings (their centres): left out of the streamed tiles
  exclude: [
    { x: 1789.4, z: -3274.6, r: 3 }, { x: 1779.0, z: -3272.5, r: 3 }, { x: 1798.3, z: -3270.0, r: 3 },
    { x: 1813.2, z: -3284.7, r: 3 }, { x: 1821.0, z: -3291.8, r: 3 }
  ],
  osm: 'w75576246',
  staffOsm: 'w1528049839', // the low house beyond the new wing
  storey: 3.1, // the windows' grid in the materials (each part's own storey scales v to it)
  bay: 2.7,
  // a window in its storey (m up from the floor) and its half width
  win: { lo: 0.8, hi: 2.35, half: 0.6 },
  roofT: 0.25, // a pitched roof's thickness: the walls end under it
  // The volumes. `ring`: the walls on the ground (world x, z; outside on the left of a → b seen from above, as wallFrame
  // wants it); `top` a flat roof's height or `roof` the surveyed triangles' key; `floor` the lowest floor and `storey`
  // the part's own (floors from there up); `base` how far down the walls reach
  parts: [
    // The chalet: the main house and its west wing under the two surveyed roofs. Its east wall over the annex's roof
    // and the corner over the See Café block stand on the survey's upper outline (under those roofs the two meet)
    { id: 'chalet', roof: 'chalet', floor: 13.4, storey: 3.0, base: 11.0, loft: 28.4,
      ring: [[1772.2, -3277.16], [1774.15, -3267.75], [1775.92, -3268.22], [1776.58, -3265.04], [1781.8, -3266.12], [1782.02, -3265.07],
        [1794.24, -3267.61], [1794.31, -3268.29], [1799.7, -3270.1], [1797.34, -3281.3], [1796.79, -3283.98], [1791.18, -3282.81],
        [1791.34, -3281.96], [1779.05, -3279.41], [1779.21, -3278.61]] },
    // The café: the curved glazed pavilion before the chalet (a light well 2.3 m wide between them) and the white See
    // Café block east of it, under one flat roof (the pavilion's green roof, the block's roof terrace)
    { id: 'cafe', top: 20.09, floor: 10.84, storey: 3.15, base: 9.8,
      ring: [[1794.31, -3268.29], [1794.78, -3265.46], [1789.17, -3264.08], [1789.03, -3260.14], [1786.62, -3259.8], [1786.82, -3255.19],
        [1791.41, -3255.01], [1794.34, -3255.39], [1797.21, -3256.14], [1801.48, -3258.33], [1799.64, -3262.78], [1808.33, -3267.04],
        [1805.64, -3272.54], [1799.6, -3269.5], [1799.3, -3270.0]] },
    // The white annex between the chalet and the new wing, four floors over the lake side; the entrance on the road
    { id: 'annex', top: 23.5, floor: 10.84, storey: 3.15, base: 9.8,
      ring: [[1799.6, -3269.5], [1810.07, -3274.75], [1809.12, -3276.65], [1804.59, -3284.92], [1797.34, -3281.3], [1799.7, -3270.1]] },
    // The new wing towards the north-east: four floors under a low gable, its long front to the lake
    { id: 'wing', roof: 'wing', floor: 9.71, storey: 3.1, base: 8.7,
      ring: [[1809.12, -3276.65], [1822.16, -3283.39], [1821.14, -3285.36], [1816.36, -3292.07], [1804.16, -3285.75], [1804.59, -3284.92]] },
    // The low house beyond it: three floors under its own gable
    { id: 'staff', roof: 'staff', floor: 9.05, storey: 3.1, base: 8.0,
      ring: [[1816.36, -3292.07], [1821.14, -3285.36], [1826.89, -3288.34], [1821.96, -3297.86], [1815.17, -3294.35]] }
  ],
  // The pitched roofs as surveyed: triangles [x, y, z × 3]
  roofs: {
    chalet: [
      // the main house (batch 1)
      [1781.69, 28.95, -3266.66, 1791.34, 33.57, -3267, 1786.81, 32.07, -3273.65],
      [1791.34, 33.57, -3267, 1788.36, 33.57, -3281.34, 1786.81, 32.07, -3273.65],
      [1786.81, 32.07, -3273.65, 1788.36, 33.57, -3281.34, 1779.33, 28.95, -3278.07],
      [1778.24, 28.46, -3278.41, 1778.62, 28.65, -3278.49, 1777.87, 28.46, -3280.19],
      [1778.62, 28.65, -3278.49, 1779.33, 28.95, -3278.07, 1777.87, 28.46, -3280.19],
      [1777.87, 28.46, -3280.19, 1779.33, 28.95, -3278.07, 1788.16, 33.57, -3282.32],
      [1779.33, 28.95, -3278.07, 1788.36, 33.57, -3281.34, 1788.16, 33.57, -3282.32],
      [1788.16, 33.57, -3282.32, 1788.36, 33.57, -3281.34, 1790.17, 32.49, -3282.74],
      [1790.01, 32.49, -3283.59, 1790.17, 32.49, -3282.74, 1797.57, 28.46, -3285.16],
      [1800.86, 28.46, -3269.28, 1797.57, 28.46, -3285.16, 1796.09, 31, -3268.29],
      [1797.57, 28.46, -3285.16, 1790.17, 32.49, -3282.74, 1796.09, 31, -3268.29],
      [1790.17, 32.49, -3282.74, 1788.36, 33.57, -3281.34, 1796.09, 31, -3268.29],
      [1788.36, 33.57, -3281.34, 1791.34, 33.57, -3267, 1796.09, 31, -3268.29],
      [1796.26, 30.98, -3267.68, 1796.09, 31, -3268.29, 1795.29, 31.5, -3267.47],
      [1796.09, 31, -3268.29, 1791.34, 33.57, -3267, 1795.29, 31.5, -3267.47],
      [1795.42, 31.5, -3266.83, 1795.29, 31.5, -3267.47, 1791.54, 33.57, -3266.02],
      [1795.29, 31.5, -3267.47, 1791.34, 33.57, -3267, 1791.54, 33.57, -3266.02],
      [1791.34, 33.57, -3267, 1781.69, 28.95, -3266.66, 1791.54, 33.57, -3266.02],
      [1791.54, 33.57, -3266.02, 1781.69, 28.95, -3266.66, 1781.24, 28.46, -3263.89],
      [1781.69, 28.95, -3266.66, 1781.21, 28.66, -3266, 1781.24, 28.46, -3263.89],
      [1781.24, 28.46, -3263.89, 1781.21, 28.66, -3266, 1780.82, 28.46, -3265.92],
      // the west wing (batch 2; its valleys on the main roof brought down 0.62 m onto the main house's slope, where the
      // survey left a slot open under them)
      [1779.33, 28.95, -3278.07, 1773.5, 32.69, -3270.89, 1786.81, 32.07, -3273.65],
      [1786.81, 32.07, -3273.65, 1773.5, 32.69, -3270.89, 1781.69, 28.95, -3266.66],
      [1782.01, 28.74, -3265.14, 1781.8, 29.27, -3266.12, 1775.81, 28.74, -3263.86],
      [1781.8, 29.27, -3266.12, 1781.69, 28.95, -3266.66, 1775.81, 28.74, -3263.86],
      [1775.81, 28.74, -3263.86, 1781.69, 28.95, -3266.66, 1775.16, 30.45, -3266.98],
      [1781.69, 28.95, -3266.66, 1773.5, 32.69, -3270.89, 1775.16, 30.45, -3266.98],
      [1775.16, 30.45, -3266.98, 1773.5, 32.69, -3270.89, 1773.39, 30.39, -3266.51],
      [1773.39, 30.39, -3266.51, 1773.5, 32.69, -3270.89, 1772.52, 32.69, -3270.69],
      [1772.52, 32.69, -3270.69, 1773.5, 32.69, -3270.89, 1771.02, 28.74, -3277.93],
      [1773.5, 32.69, -3270.89, 1779.33, 28.95, -3278.07, 1771.02, 28.74, -3277.93],
      [1779.33, 28.95, -3278.07, 1779.21, 29.27, -3278.61, 1771.02, 28.74, -3277.93],
      [1779.21, 29.27, -3278.61, 1779.05, 28.84, -3279.41, 1771.02, 28.74, -3277.93],
      [1771.02, 28.74, -3277.93, 1779.05, 28.84, -3279.41, 1786.52, 28.74, -3281.15],
      [1786.52, 28.74, -3281.15, 1779.05, 28.84, -3279.41, 1786.56, 28.84, -3280.97]
    ],
    wing: [
      [1806.34, 24.73, -3280.45, 1806.79, 24.73, -3280.68, 1803.48, 22.24, -3285.97],
      [1803.48, 22.24, -3285.97, 1806.79, 24.73, -3280.68, 1817.61, 22.24, -3293.28],
      [1806.79, 24.73, -3280.68, 1820.02, 24.73, -3287.53, 1817.61, 22.24, -3293.28],
      [1817.61, 22.24, -3293.28, 1820.02, 24.73, -3287.53, 1820.47, 24.73, -3287.76],
      [1820.47, 24.73, -3287.76, 1820.02, 24.73, -3287.53, 1822.84, 22.24, -3283.18],
      [1809.35, 22.24, -3276.2, 1822.84, 22.24, -3283.18, 1809.21, 22.38, -3276.47],
      [1822.84, 22.24, -3283.18, 1820.02, 24.73, -3287.53, 1809.21, 22.38, -3276.47],
      [1820.02, 24.73, -3287.53, 1806.79, 24.73, -3280.68, 1809.21, 22.38, -3276.47],
      [1809.21, 22.38, -3276.47, 1806.79, 24.73, -3280.68, 1808.57, 22.38, -3276.14],
      [1806.79, 24.73, -3280.68, 1806.34, 24.73, -3280.45, 1808.57, 22.38, -3276.14]
    ],
    staff: [
      [1822.28, 18.32, -3298.87, 1824.54, 21.16, -3292.87, 1825.21, 21.16, -3293.22],
      [1825.21, 21.16, -3293.22, 1824.54, 21.16, -3292.87, 1827.9, 18.77, -3288.02],
      [1821.49, 18.77, -3284.7, 1827.9, 18.77, -3288.02, 1821.14, 19.08, -3285.36],
      [1827.9, 18.77, -3288.02, 1824.54, 21.16, -3292.87, 1821.14, 19.08, -3285.36],
      [1821.14, 19.08, -3285.36, 1824.54, 21.16, -3292.87, 1818.8, 21.16, -3289.9],
      [1818.8, 21.16, -3289.9, 1824.54, 21.16, -3292.87, 1817.4, 19.8, -3292.61],
      [1824.54, 21.16, -3292.87, 1822.28, 18.32, -3298.87, 1817.4, 19.8, -3292.61],
      [1815.69, 19.8, -3291.72, 1816.36, 19.8, -3292.07, 1814.16, 18.32, -3294.67],
      [1816.36, 19.8, -3292.07, 1817.4, 19.8, -3292.61, 1814.16, 18.32, -3294.67],
      [1817.4, 19.8, -3292.61, 1822.28, 18.32, -3298.87, 1814.16, 18.32, -3294.67]
    ]
  },
  // The café pavilion's glazed walls (the cafe ring's walls i → i + 1): the west end, the curved front, the east end;
  // the glass from the terrace up `glass` m, a timber fascia over it, the dark skirt up to the roof's white coping
  pavilion: { walls: [4, 5, 6, 7, 8, 9], glass: 4.2, fascia: 0.9, awning: { walls: [5, 6, 7, 8], out: 1.9, drop: 0.6 } },
  // The See Café block's front (the cafe ring's wall 10): the name across its top floor (kept free of windows), yellow
  // awnings over the windows of the floor under it
  seeCafe: { wall: 10, name: { w: 6.4, y0: 18.0, y1: 19.3 }, awnings: { y: 16.55, out: 1.6, drop: 0.55 } },
  // The entrance on the road: the annex's north wall (its ring's wall 3), the doors and the grey panel beside them, the
  // red band over them standing out as a canopy on two posts
  entrance: { part: 'annex', wall: 3, floor: 13.99, doors: [1.0, 3.1], panel: [3.6, 6.9], band: { s0: 0.15, y0: 16.55, y1: 17.45, out: 1.5 }, posts: [0.55, 7.6] },
  // The balconies (a part's ring wall i): slab on the floor `floors` (m), out of the wall, from s0 to the wall's end − s1
  balconies: [
    { part: 'chalet', wall: 5, floors: [19.4, 22.4, 25.4], out: 1.45, s0: 0.25, s1: 0.25, awnings: [25.4] }, // the south gable
    { part: 'chalet', wall: 3, floors: [19.4, 22.4, 25.4], out: 1.45, s0: 0.2, s1: 0.1, awnings: [22.4, 25.4] }, // the west wing's south front
    { part: 'chalet', wall: 0, floors: [19.4, 22.4, 25.4], out: 1.3, s0: 1.0, s1: 1.0 }, // the west gable
    { part: 'chalet', wall: 8, floors: [25.4], out: 1.3, s0: 1.2, s1: 1.2 }, // the east side, over the annex's roof
    { part: 'wing', wall: 0, floors: [12.81, 15.91, 19.01], out: 1.7, s0: 0.35, s1: 0.35, dividers: 2 } // the wing's lake front
  ],
  // The café's terrace before the pavilion: a paved deck (world x, z) at `y`, its kerb down to the ground
  deck: { y: 12.88, ring: [[1786.82, -3255.19], [1787.3, -3250.6], [1792.0, -3250.0], [1798.4, -3251.4], [1801.3, -3255.0], [1801.48, -3258.33],
    [1797.21, -3256.14], [1794.34, -3255.39], [1791.41, -3255.01]] },
  parasols: [[1790.0, -3252.4], [1794.6, -3252.6], [1798.6, -3254.1]],
  // The red sails over the lounge west of the pavilion: three corners each (x, z, height over the ground)
  sails: [
    [[1777.6, -3261.6, 3.3], [1785.2, -3260.7, 2.6], [1780.6, -3255.6, 2.4]],
    [[1781.4, -3253.6, 3.1], [1786.0, -3249.0, 2.5], [1778.4, -3250.0, 2.3]]
  ],
  // The banners before the See Café block: s along its front, o out of it
  banners: { s: [1.6, 4.8, 8.0], o: 3.4, pole: 5.2, w: 0.8, h: 3.0 },
  // The solar panels on the wing's lake-side slope: s along its front, o from the eaves (out of the front) inwards
  solar: { s0: 1.2, s1: 1.2, o0: 0.0, o1: 4.2 }
};

export const part = (id) => SEEBUEL.parts.find((p) => p.id === id);
/** The wall i → i + 1 of a part's ring as a frame (outside on its normal) */
export function wallOf(id, i) {
  const r = part(id).ring;
  return wallFrame(r[i], r[(i + 1) % r.length]);
}

/** The roof's height over (x, z): the highest of a roof's triangles there (one roof by its key, or all), or null */
export function roofY(x, z, key = null) {
  let best = null;
  for (const name of key ? [key] : Object.keys(SEEBUEL.roofs)) {
    for (const t of SEEBUEL.roofs[name]) {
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

/** A part's height over (x, z) when the point lies in its outline (its flat roof, or its roof's triangles), else null */
export function partTop(p, x, z) {
  if (!pointInRing(p.ring, x, z)) return null;
  if (p.top !== undefined) return p.top;
  return roofY(x, z, p.roof) ?? roofY(x, z) ?? null;
}

/**
 * The top of a part's wall F: [{ s, y }] at its ends and wherever it passes under a roof triangle's edge (linear
 * between them); a flat roof's walls end at its top, a pitched roof's under the roof (the survey's less its thickness)
 */
export function wallTops(F, p) {
  if (p.top !== undefined) return [{ s: 0, y: p.top }, { s: F.len, y: p.top }];
  const tris = SEEBUEL.roofs[p.roof];
  const S = new Set([0, F.len]);
  const [ax, az] = F.a, dx = F.u[0] * F.len, dz = F.u[1] * F.len;
  for (const t of tris) {
    for (let i = 0; i < 3; i++) {
      const q0 = [t[i * 3], t[i * 3 + 2]], q1 = [t[((i + 1) % 3) * 3], t[((i + 1) % 3) * 3 + 2]];
      const ex = q1[0] - q0[0], ez = q1[1] - q0[1], den = dx * ez - dz * ex;
      if (Math.abs(den) < 1e-9) continue;
      const w = ((q0[0] - ax) * ez - (q0[1] - az) * ex) / den, v = ((q0[0] - ax) * dz - (q0[1] - az) * dx) / den;
      // (a kink within 10 cm of the wall's end is its corner's)
      if (w * F.len > 0.1 && w * F.len < F.len - 0.1 && v >= -1e-6 && v <= 1 + 1e-6) S.add(w * F.len);
    }
  }
  const out = [];
  let last = null;
  for (const s of [...S].sort((a, b) => a - b)) {
    if (out.length && s - out[out.length - 1].s < 0.02) continue;
    const sc = Math.min(F.len - 0.02, Math.max(0.02, s));
    let y = null;
    for (const o of [-0.05, -0.3, 0.05, 0.3, -0.8]) { y = roofY(...onWall(F, sc, o), p.roof); if (y !== null) break; }
    if (y === null) y = last ?? p.floor + 3 * p.storey;
    last = y;
    out.push({ s, y: y - SEEBUEL.roofT });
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

/** The highest of the other parts over (x, z) (another part standing against a wall there), or −Infinity */
export function coverAt(p, x, z) {
  let hi = -Infinity;
  for (const q of SEEBUEL.parts) {
    if (q === p) continue;
    const y = partTop(q, x, z);
    if (y !== null) hi = Math.max(hi, y);
  }
  return hi;
}

/** The highest of the other parts standing against a wall F (sampled 0.3 m out of it), or −Infinity */
export function coverAlong(p, F) {
  let hi = -Infinity;
  for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) hi = Math.max(hi, coverAt(p, ...onWall(F, f * F.len, 0.3)));
  return hi;
}

// The vertex colours of the walls (times the materials' colours): the chalet's warm grey plaster and its gables' dark
// boards, the annexes' white, the wing's cream back, the new wing's and the low house's red-brown boards
export const TINTS = {
  chalet: [0.86, 0.79, 0.7], white: [1, 1, 1], cream: [0.98, 0.93, 0.83],
  redwood: [1, 1, 1], darkwood: [0.42, 0.48, 0.52]
};

/**
 * The look of a part's wall i (i → i + 1) in floor band k (0: the part's lowest floor; −1 under it):
 * { bucket: 'plaster' | 'timber', tint, windows }
 */
export function wallStyle(id, i, k, y0) {
  const p = part(id);
  if (k < 0) return { bucket: 'plaster', tint: TINTS[id === 'chalet' ? 'chalet' : 'white'], windows: false };
  if (id === 'chalet') {
    if (y0 >= p.loft - 0.05) return { bucket: 'timber', tint: TINTS.darkwood, windows: true };
    // (windows only over the ground and the roofs of the parts against it: js/seebuel.js)
    return { bucket: 'plaster', tint: TINTS.chalet, windows: true };
  }
  if (id === 'cafe') {
    // the See Café front: its top floor carries the name
    if (i === SEEBUEL.seeCafe.wall) return { bucket: 'plaster', tint: TINTS.white, windows: k < 2 };
    return { bucket: 'plaster', tint: TINTS.white, windows: i === 11 };
  }
  if (id === 'annex') {
    // (its walls on the chalet and the wing closed; the entrance's floor on the road closed round the doors)
    if (i === 2 || i === 4 || i === 5) return { bucket: 'plaster', tint: TINTS.white, windows: false };
    if (i === SEEBUEL.entrance.wall && k <= 1) return { bucket: 'plaster', tint: TINTS.white, windows: false };
    return { bucket: 'plaster', tint: TINTS.white, windows: true };
  }
  if (id === 'wing') {
    if (i === 0) return { bucket: 'timber', tint: TINTS.redwood, windows: true }; // the lake front in boards
    if (i === 3) return { bucket: 'plaster', tint: TINTS.cream, windows: true }; // the back on the road
    return { bucket: 'plaster', tint: TINTS.white, windows: false }; // the gable ends
  }
  // the low house: red-brown boards over a plastered ground floor on its lake and east sides
  if ((i === 1 || i === 2) && k >= 1) return { bucket: 'timber', tint: TINTS.redwood, windows: true };
  return { bucket: 'plaster', tint: TINTS.cream, windows: i !== 0 && i !== 4 };
}

/** The outlines the player's walls stand on at the ground (js/landmarks.js): the hotel's parts, and the low house's */
export const groundOutlines = () => SEEBUEL.parts.filter((p) => p.id !== 'staff').map((p) => p.ring);
export const staffOutlines = () => [part('staff').ring];

/** The bays' middles along a stretch [s0, s1] (laid out from its middle, a window `need` m each side fitting in) */
export function bays(s0, s1, bay = SEEBUEL.bay, need = SEEBUEL.win.half + 0.4) {
  const mid = (s0 + s1) / 2, half = (s1 - s0) / 2, out = [];
  for (let k = -Math.floor(half / bay) - 1; k <= Math.floor(half / bay) + 1; k++) {
    const s = mid + k * bay;
    if (Math.abs(k * bay) + need <= half + 1e-9) out.push(s);
  }
  return out;
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
