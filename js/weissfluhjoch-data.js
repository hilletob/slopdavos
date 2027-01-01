// The Weissfluhjoch (2662 m; js/weissfluhjoch.js): the Bergrestaurant Parsenn over the Parsennbahn's underground end, the
// institute (SLF) east of it, and north of both the Schifer gondola's hall, the yellow house and the Gipfelbahn's station.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: the roofs' outlines are swissBUILDINGS3D's (tiles 11/1737/1047, 11/1737/1048, 11/1738/1048); every height is
// swissSURFACE3D's (2020, 0.5 m: the building model has them 5 to 25 m too high here, an old fault of its own); world frame,
// y = m a.s.l. − 1558 (js/davos-frame.js).
//  - OpenStreetMap w107675934: the restaurant (roof 1112.9, its timber top storey 1115.8) and the low wing behind it;
//    w1526307047 the long white house west of the yard; w25675180 the institute; w107675929 the lifts' buildings.
//  - on no footprint of OSM's: the stone tower with the roof terrace at the restaurant's east corner, the decks over the
//    ground (the terrace 1104.3, the yard 1108.4), the institute's concrete tower 1118.1, the slab over the track.
// The look after photographs on Wikimedia Commons (search "Weissfluhjoch"): the restaurant from the path in summer and its
// terrace, the aerial ones of winter from the south and the west, the institute's west side, the lifts' buildings from the
// slope north-west of them and from the Weissfluh.
// The restaurant: a pier of field stones at the corner, dark boards, two ribbons of windows in red frames, the lettering
// between them, a red rail round the roof. The institute: two storeys of field stones with brown shutters over a
// basement, a band of solar panels, a storey of larch, panels again; behind it a house of weathered boards with panels
// over its windows; a light top storey at the east end; the tower of grey sheets with the snowflake. The lifts: a hall with
// a red-brown upper storey, a yellow house with a grey box on it, two red-brown towers the Gipfelbahn's cabins enter.

import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';
import { BERGBAHNEN } from './bergbahnen-data.js';

export const WEISSFLUHJOCH = {
  osm: 'w107675929',
  // swissBUILDINGS3D's buildings (their centres): left out of the streamed tiles
  exclude: [
    // the SLF and the restaurant (11/1737/1048)
    [-1992.3, -4144.5], [-1978.1, -4130.9], [-1938.5, -4147.6], [-1992.9, -4148.2], [-1972.8, -4152.1],
    [-1997.6, -4132.6], [-1958.7, -4147.4], [-2001.6, -4133.5], [-1970.3, -4142.8],
    // the top station (11/1737/1048)
    [-1906.7, -4096.5], [-1917.6, -4087.0], [-1942.8, -4086.4], [-1935.1, -4084.7], [-1934.1, -4101.7], [-1918.6, -4094.8], [-1963.5, -4088.0],
    // the institute's long block east of it (11/1738/1048)
    [-1889.9, -4095.0], [-1890.5, -4104.7], [-1881.5, -4093.6],
    // the gallery (11/1737/1047)
    [-1924.5, -4066.5], [-1922.6, -4052.6]
  ].map(([x, z]) => ({ x, z, r: 3 })),
  base: 1086, // the lowest the walls reach
  // The skins' bands, world heights: `slf` the institute's long block (the basement's row, two storeys of stone, panels,
  // the larch storey, panels up to the roof); `larch` the house of boards behind it (the stone foot, the row of windows under
  // the panels); `parsenn` the restaurant (the terrace, the two ribbons of windows, the boards between and over them)
  slf: { stone: 1103.2, storey: 2.8, solar1: 1111.6, larch: 1112.6, solar2: 1114.5, top: 1115.42 },
  larch: { stone: 1115.6, sill: 1117.85, head: 1119.3, solar: 1119.5, top: 1120.45 },
  parsenn: { terrace: 1104.3, low: [1104.9, 1107.15], high: [1109.3, 1111.5], top: 1112.85 },
  panel: { storey: 2.9 }, yellow: { storey: 3.1, from: 1099 }, redblock: { upper: 1106.0 }, station: { floor: 1100.3, storey: 3.4 },
  // The volumes, each a roof over its outline (world x, z): `top` a flat roof's height or `roof` a plane
  // y = y0 + gx (x + 1950) + gz (z + 4100); `style` the skin of its walls, `south`, `north`, `east`, `west` another for the
  // walls facing there; `osm` the footprint whose walls they stand in for (none: the module's own colliders); `windows:
  // false` closed; `deck` a floor one walks on (js/terrain.js addLevelArea)
  parts: [
    // the restaurant, its timber top storey, the lift's shaft beside it, the stone tower at its east corner
    { id: 'restaurant', style: 'stone', south: 'parsenn', north: 'parsenn', osm: 'w107675934', top: 1112.85, roofRail: 'red', ring: [[-1922.2, -4076.8], [-1923.8, -4094.6], [-1948.0, -4092.4], [-1946.4, -4074.6]] },
    { id: 'restaurant-top', style: 'parsenn', windows: false, osm: 'w107675934', top: 1115.8, antennas: [[0.12, 0.2, 3.5]], ring: [[-1940.1, -4083.0], [-1941.1, -4092.7], [-1923.5, -4094.5], [-1922.5, -4084.8]] },
    { id: 'shaft', style: 'plain', windows: false, osm: 'w107675934', top: 1116.5, ring: [[-1942.9, -4091.7], [-1939.1, -4092.0], [-1938.4, -4085.0], [-1942.2, -4084.7]] },
    { id: 'tower', style: 'stone', top: 1108.75, roofRail: 'red', ring: [[-1922.1, -4073.6], [-1912.8, -4072.4], [-1911.5, -4082.8], [-1915.1, -4083.5], [-1922.9, -4083.0]] },
    // the yard over the ground: behind the tower, and from the restaurant to the white house (the way in underneath it)
    { id: 'yard-east', style: 'stone', windows: false, deck: true, top: 1108.35, ring: [[-1922.9, -4083.0], [-1915.1, -4083.5], [-1915.5, -4092.4], [-1911.6, -4092.3], [-1910.7, -4097.4], [-1923.6, -4098.4]] },
    { id: 'yard-west', style: 'plain', windows: false, deck: true, top: 1108.4,
      ring: [[-1958.6, -4073.9], [-1957.4, -4086.0], [-1949.5, -4096.3], [-1923.6, -4098.4], [-1923.8, -4094.6], [-1948.0, -4092.4], [-1946.5, -4075.9], [-1952.7, -4075.7], [-1952.6, -4074.3]] },
    { id: 'north-wing', style: 'panel', osm: 'w107675934', top: 1111.7, ring: [[-1922.5, -4099.0], [-1923.2, -4106.3], [-1945.8, -4104.3], [-1945.1, -4097.0]] },
    { id: 'white-house', style: 'panel', osm: 'w1526307047', top: 1113.7, ring: [[-1958.3, -4073.8], [-1966.2, -4073.1], [-1968.8, -4102.1], [-1961.0, -4102.8]] },
    // the slab over the funicular's last metres, stepping down the slope
    { id: 'gallery', style: 'plain', windows: false, roof: { y0: 1110.6, gx: -0.05, gz: -0.31 },
      ring: [[-1927.0, -4055.7], [-1919.8, -4057.2], [-1921.3, -4066.2], [-1921.6, -4068.3], [-1922.5, -4073.9], [-1923.0, -4077.3], [-1928.8, -4076.7], [-1928.0, -4069.4], [-1929.1, -4068.2]] },
    { id: 'gallery-end', style: 'plain', windows: false, roof: { y0: 1110.0, gx: -0.05, gz: -0.31 }, ring: [[-1927.0, -4055.7], [-1925.4, -4047.9], [-1918.2, -4049.4], [-1919.8, -4057.2]] },
    // the institute: the long block, the house of boards behind it, the light top storey at the east end, the tower of sheets
    // with the emblem, the low stone wing under it
    { id: 'slf-block', style: 'slf', osm: 'w25675180', top: 1115.42, roofRail: 'galv', antennas: [[0.93, 0.7, 4.0]],
      ring: [[-1901.2, -4104.4], [-1901.8, -4104.5], [-1904.2, -4089.9], [-1878.1, -4085.4], [-1877.1, -4091.0], [-1877.6, -4091.1], [-1887.0, -4092.7], [-1886.4, -4096.1], [-1885.7, -4099.7], [-1901.5, -4102.4]] },
    { id: 'slf-back', style: 'boards', south: 'larch', osm: 'w25675180', top: 1120.45, antennas: [[0.1, 0.5, 5.0], [0.8, 0.45, 3.5]], weatherMast: [0.9, 0.62, 6.0],
      ring: [[-1880.5, -4098.4], [-1902.1, -4102.0], [-1900.5, -4110.9], [-1879.0, -4107.3]] },
    { id: 'slf-stair', style: 'panel', osm: 'w25675180', top: 1119.2, roofRail: 'galv', ring: [[-1886.8, -4096.6], [-1887.6, -4092.3], [-1876.2, -4090.4], [-1875.5, -4094.7]] },
    { id: 'slf-top', style: 'panel', osm: 'w25675180', top: 1118.35, ring: [[-1876.9, -4099.5], [-1885.5, -4100.9], [-1886.5, -4095.1], [-1877.9, -4093.6]] },
    { id: 'slf-tower', style: 'sheets', windows: false, top: 1118.1, ring: [[-1909.8, -4095.4], [-1903.1, -4094.3], [-1902.5, -4097.9], [-1909.2, -4099.0]] },
    { id: 'slf-wing', style: 'stone', windows: false, top: 1109.1, ring: [[-1910.0, -4102.0], [-1911.6, -4092.2], [-1903.6, -4090.8], [-1901.9, -4100.7]] },
    // the yellow house with the grey box on it
    { id: 'yellow-house', style: 'yellow', osm: 'w107675929', top: 1111.4, antennas: [[0.55, 0.3, 2.2]],
      ring: [[-1991.5, -4141.8], [-1991.7, -4137.6], [-1971.2, -4136.6], [-1970.6, -4148.6], [-1991.2, -4149.5], [-1991.3, -4147.0], [-1990.3, -4146.9], [-1990.6, -4141.8]] },
    { id: 'yellow-west', style: 'yellow', osm: 'w107675929', top: 1111.4, ring: [[-1988.6, -4152.4], [-1988.8, -4149.4], [-1991.2, -4149.5], [-1991.3, -4147.0], [-1994.0, -4147.1], [-1994.2, -4143.4], [-1997.2, -4143.6], [-1996.8, -4152.7]] },
    { id: 'grey-box', style: 'sheets', windows: false, osm: 'w107675929', top: 1116.05, antennas: [[0.3, 0.35, 4.0], [0.7, 0.6, 2.5]], ring: [[-1994.5, -4147.6], [-1994.8, -4141.4], [-1990.1, -4141.2], [-1989.8, -4147.4]] },
    { id: 'yellow-porch', style: 'oxblood', osm: 'w107675929', top: 1111.2, ring: [[-1977.5, -4137.2], [-1974.3, -4137.0], [-1974.6, -4127.4], [-1977.8, -4127.6]] },
    // the Gipfelbahn's station: a tower per cabin (its mouth in the west wall), a lower bay between, the hall behind them
    // under a roof that falls to the yard
    { id: 'gipfel-n', style: 'oxblood', windows: false, osm: 'w107675929', roof: { y0: 1101.0, gx: -0.222, gz: -0.037 }, ring: [[-2003.3, -4143.9], [-2004.16, -4137.36], [-1999.0, -4136.7], [-1998.2, -4143.3]] },
    { id: 'gipfel-s', style: 'oxblood', windows: false, osm: 'w107675929', roof: { y0: 1101.0, gx: -0.222, gz: -0.037 }, ring: [[-2005.14, -4129.84], [-2006.0, -4123.3], [-2004.5, -4121.8], [-1999.6, -4121.4], [-1999.4, -4129.1]] },
    { id: 'gipfel-bay', style: 'redblock', osm: 'w107675929', top: 1109.7, ring: [[-2004.16, -4137.36], [-2005.14, -4129.84], [-1999.4, -4129.1], [-1999.0, -4136.7]] },
    { id: 'gipfel-hall', style: 'oxblood', osm: 'w107675929', roof: { y0: 1100.7, gx: -0.222, gz: -0.037 },
      ring: [[-1994.2, -4142.9], [-1998.2, -4143.3], [-1999.0, -4136.7], [-1999.4, -4129.1], [-1999.6, -4121.4], [-1992.7, -4121.2], [-1992.5, -4126.0], [-1990.1, -4125.7], [-1989.3, -4137.5], [-1991.7, -4137.6], [-1991.5, -4141.8], [-1994.3, -4141.9]] },
    { id: 'garage', style: 'panel', osm: 'w107675929', top: 1108.45, ring: [[-2004.5, -4121.8], [-1992.7, -4121.2], [-1993.0, -4114.8], [-2004.7, -4111.0]] },
    // the gondola's hall with its long flat wing, and the low ones between it and the yellow house
    { id: 'gondola', style: 'redblock', redRoof: true, osm: 'w107675929', top: 1111.9, antennas: [[0.5, 0.2, 2.5]], ring: [[-1962.5, -4162.6], [-1963.1, -4148.5], [-1964.6, -4148.5], [-1965.2, -4131.8], [-1953.5, -4133.5], [-1952.3, -4162.2]] },
    { id: 'hall-east', style: 'redblock', redRoof: true, osm: 'w107675929', top: 1110.95, ring: [[-1953.5, -4133.4], [-1952.4, -4161.0], [-1922.5, -4159.9], [-1922.8, -4153.0]] },
    { id: 'pavilion', style: 'redblock', osm: 'w107675929', top: 1110.1, ring: [[-1964.6, -4148.4], [-1965.0, -4136.6], [-1971.2, -4136.9], [-1970.7, -4148.5]] },
    { id: 'low-wing', style: 'panel', osm: 'w107675929', top: 1102.8, ring: [[-1962.8, -4155.2], [-1963.1, -4148.5], [-1970.6, -4148.4], [-1982.6, -4149.1], [-1982.5, -4156.1]] }
  ],
  // The restaurant's front (a on the left for someone before it): the pier at its corner, the lettering between the
  // ribbons, the red awning over the way in
  front: { a: [-1946.4, -4074.6], b: [-1922.2, -4076.8], pier: 1.5, name: { from: 7.4, to: 18.2, y0: 1107.25, y1: 1109.25 }, awning: [14.6, 17.6] },
  // The terrace before it: its outline, its floor; the edges with a rail; the rows of posts under its edge; the flag poles
  terrace: {
    y: 1104.3, ring: [[-1947.0, -4074.55], [-1946.4, -4074.6], [-1922.3, -4076.8], [-1920.9, -4065.2], [-1939.0, -4063.6], [-1943.2, -4064.6], [-1946.4, -4070.0]],
    rail: [[[-1921.8, -4073.4], [-1920.9, -4065.2]], [[-1920.9, -4065.2], [-1939.0, -4063.6]], [[-1939.0, -4063.6], [-1943.2, -4064.6]], [[-1943.2, -4064.6], [-1945.2, -4068.0]]],
    flags: [[-1942.4, -4063.4], [-1940.6, -4063.2], [-1938.8, -4063.1]]
  },
  // The stone tower's front towards the valley: its piers stand before the dark space under the terrace's level
  piers: { a: [-1922.1, -4073.6], b: [-1912.8, -4072.4], at: [0.45, 3.2, 6.1, 8.9], half: 0.42, out: 0.7, foot: 1103.9 },
  // More lettering (a wall a → b of the part, `from`–`to` m along it, y0–y1; `cell` the atlas' cell)
  decals: [
    { part: 'slf-tower', a: [-1909.8, -4095.4], b: [-1903.1, -4094.3], from: 0.5, to: 6.3, y0: 1113.4, y1: 1116.25, cell: 'slf' },
    { part: 'slf-tower', a: [-1909.2, -4099.0], b: [-1909.8, -4095.4], from: 0.2, to: 3.4, y0: 1113.2, y1: 1114.78, cell: 'slf' },
    { part: 'gipfel-bay', a: [-2004.16, -4137.36], b: [-2005.14, -4129.84], from: 1.3, to: 6.1, y0: 1107.9, y1: 1109.4, cell: 'sign' }
  ],
  // The ropes' openings: the Schifer gondola's in the gondola hall's north wall (the Gipfelbahn's cabins enter the mouths)
  openings: [{ lift: 'Schiferbahn 2', a: [-1952.3, -4162.2], b: [-1962.5, -4162.6], half: 2.6, y0: 1103.2, y1: 1111.0 }],
  // The Gipfelbahn's mouths, a hole in each tower's west wall (a → b, its middle `s` m along it), and the end of its rope 3.2 m
  // inside them (js/bergbahnen.js ropeSupports), at the height at which the cabins stand on the floor; the lanes 13 m apart
  mouths: [
    { part: 'gipfel-n', a: [-2003.3, -4143.9], b: [-2004.16, -4137.36], s: 3.8, half: 2.2, y0: 1103.8, y1: 1113.15, deep: 4.9 },
    { part: 'gipfel-s', a: [-2005.14, -4129.84], b: [-2006.0, -4123.3], s: 2.6, half: 2.2, y0: 1103.8, y1: 1113.15, deep: 4.9 }
  ],
  // The funicular's hall underground (js/bergbahnen.js undergroundEnds, carved out of the tiles and lined by
  // js/missions-parsenn.js): the last 45 m of the track and 8 m past its end, 2.7 m left of it and 5.4 m right, from
  // a metre under the rails to 7.5 m over them; nothing of the building may stand in it
  hall: { line: 'Parsennbahn|1160', back: 45, beyond: 8, left: 2.7, right: 5.4, under: 1, over: 7.5 }
};

/** The part by its id */
export const partById = (id) => WEISSFLUHJOCH.parts.find((p) => p.id === id);

/** A part's roof height over (x, z) */
export function roofAt(part, x, z) {
  if (part.top != null) return part.top;
  const plane = (r) => r.y0 + r.gx * (x + 1950) + r.gz * (z + 4100);
  return part.roof.kink ? Math.max(plane(part.roof), plane(part.roof.kink)) : plane(part.roof);
}

/** The part of the complex a point lies in (the highest roof over it), or null */
export function partAt(x, z) {
  let best = null, top = -Infinity;
  for (const p of WEISSFLUHJOCH.parts) if (pointInRing(p.ring, x, z) && roofAt(p, x, z) > top) { best = p; top = roofAt(p, x, z); }
  return best;
}

/** The outlines registered per OpenStreetMap footprint (js/landmarks.js SURVEYED_FOOTPRINTS): { osm: [ring, …] } */
export function footprints() {
  const out = {};
  for (const p of WEISSFLUHJOCH.parts) if (p.osm) (out[p.osm] ||= []).push(p.ring);
  return out;
}

/** The skin of a part's wall: the part's own, or the one it has for the side the wall faces */
export function skinOf(part, F) {
  const [x, z] = F.n, side = Math.abs(z) > Math.abs(x) ? (z > 0 ? 'south' : 'north') : x > 0 ? 'east' : 'west';
  return part[side] || part.style;
}

/** A wall's frame from p to q, turned so that its outside faces away from `ring` */
export function outFrame(p, q, ring) {
  const F = wallFrame(p, q), [x, z] = onWall(F, F.len / 2, 0.3);
  return pointInRing(ring, x, z) ? wallFrame(q, p) : F;
}

/**
 * The funicular hall's boxes, from the track (points { x, y, z } in the uphill order, its end on the Weissfluhjoch):
 * as js/bergbahnen.js carves them, { x, z (centre), ux, uz (along), hl, hw (half length, half width), y0, y1 }
 */
export function hallBoxes(track) {
  const H = WEISSFLUHJOCH.hall, list = [...track].reverse(), pts = [];
  let L = 0;
  for (let i = 0; i < list.length && L < H.back; i++) { if (i) L += Math.hypot(list[i].x - list[i - 1].x, list[i].z - list[i - 1].z); pts.push(list[i]); }
  const A = list[1], B = list[0], h = Math.hypot(B.x - A.x, B.z - A.z) || 1, g = (B.y - A.y) / h;
  for (let d = 2; d <= H.beyond; d += 2) pts.unshift({ x: B.x + (B.x - A.x) / h * d, y: B.y + g * d, z: B.z + (B.z - A.z) / h * d });
  pts.reverse();
  const o = (H.right - H.left) / 2, out = [];
  for (let k = 1; k < pts.length; k++) {
    const P = pts[k - 1], Q = pts[k], len = Math.hypot(Q.x - P.x, Q.z - P.z) || 1, ux = (Q.x - P.x) / len, uz = (Q.z - P.z) / len;
    out.push({ x: (P.x + Q.x) / 2 - uz * o, z: (P.z + Q.z) / 2 + ux * o, ux, uz, hl: len / 2 + 0.05, hw: (H.left + H.right) / 2 + 0.05,
      y0: Math.min(P.y, Q.y) - H.under, y1: Math.max(P.y, Q.y) + H.over + 0.05 });
  }
  return out;
}

/** Does the segment (x0, z0)–(x1, z1) come within `m` m of the box's plan? (separating axes) */
export function segmentInBox(box, x0, z0, x1, z1, m = 0) {
  const loc = (x, z) => { const dx = x - box.x, dz = z - box.z; return [dx * box.ux + dz * box.uz, -dx * box.uz + dz * box.ux]; };
  const [a0, b0] = loc(x0, z0), [a1, b1] = loc(x1, z1), hl = box.hl + m, hw = box.hw + m;
  if (Math.max(a0, a1) < -hl || Math.min(a0, a1) > hl || Math.max(b0, b1) < -hw || Math.min(b0, b1) > hw) return false;
  // the segment's own normal
  const nx = -(b1 - b0), nz = a1 - a0, d = nx * a0 + nz * b0, r = Math.abs(nx) * hl + Math.abs(nz) * hw;
  return Math.abs(d) <= r;
}

/**
 * Where a lift's rope crosses the wall a → b of an opening: { s (m along the wall from a), F (the wall's frame) }; the
 * rope runs from the lift's end in the building (`node`) to its next support
 */
export function ropeCrossing(open) {
  const r = BERGBAHNEN.ropeways.find((w) => w.name === open.lift), n = r.supports.length;
  const ends = [[r.supports[0], r.supports[1]], [r.supports[n - 1], r.supports[n - 2]]];
  const [node, next] = ends.sort((p, q) => Math.hypot(p[0].x - open.a[0], p[0].z - open.a[1]) - Math.hypot(q[0].x - open.a[0], q[0].z - open.a[1]))[0];
  const F = wallFrame(open.a, open.b), dx = next.x - node.x, dz = next.z - node.z;
  // node + t (dx, dz) = a + s u
  const det = dx * -F.u[1] + dz * F.u[0], ax = open.a[0] - node.x, az = open.a[1] - node.z;
  const t = (ax * -F.u[1] + az * F.u[0]) / det, s = (dx * az - dz * ax) / det;
  return { s, t, node, next, F };
}

/** Is the point inside the box (`m` m of margin taken off each side)? */
export function inBox(box, x, y, z, m = 0) {
  const dx = x - box.x, dz = z - box.z, a = dx * box.ux + dz * box.uz, b = -dx * box.uz + dz * box.ux;
  return Math.abs(a) < box.hl - m && Math.abs(b) < box.hw - m && y > box.y0 + m && y < box.y1 - m;
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
