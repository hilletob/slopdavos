// The Weissfluhjoch (2662 m; js/weissfluhjoch.js): the SLF's research station, the Parsenn restaurant on its east end,
// the Schifer gondola's and the Gipfelbahn's stations in it, and south of it the Parsennbahn's top station with its
// gallery over the arriving track. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tiles 11/1737/1048 and 11/1737/1047): the roofs' outlines and heights below are its roofs,
// each a prism down to the ground; heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js).
//  - OpenStreetMap w107675929 (the SLF and the restaurant), batches 1, 3, 4, 6, 7, 10, 12, 13, 15 of 11/1737/1048
//    (13 is a lower block wholly under batch 10's roof: left out of the tiles, not rebuilt);
//  - w25675180 (OSM names it a sports club; the photographs show it is the institute's long block east of the stone
//    tower with the emblem), batches 3, 4, 5 of 11/1738/1048, left in the tiles in the first round;
//  - w107675934 (the top station), batches 5, 8, 9; w1526307047 (the tall slab west of it), batch 14; east of them,
//    on no footprint of OSM's, batches 0, 2, 11; the gallery over the funicular's last metres south of the station,
//    batches 1 and 3 of 11/1737/1047. (Batches 0 and 2 of 11/1737/1047 are flat decks at y 1095, under the ground:
//    left in the tiles.)
// The look after two photographs. One in winter from the Parsennbahn's track below the station, looking up it
// (north-west) to where it runs into the complex: the station's front over the track's end is the Parsenn
// restaurant, dark horizontal timber with bright orange frames and bands, PARSENN / WEISSFLUHJOCH on it, a terrace on
// steel posts before its glazed floor, the dark undercroft under it, a glazed lookout on the roof; beside it a tower of
// rubble stone with a light concrete head carrying the institute's name; behind, the SLF: rubble stone with small
// windows and brown shutters, a band of solar panels, a storey clad in larch, another band of panels, a white storey,
// antennas. The other in summer from the slope north of it (Wikimedia Commons, "Weissfluhjoch Bahnen"; the Schifer
// gondola's pylon on the left, the Gipfelbahn's ropes leaving to the right): the institute's north front a tall block
// of yellow plaster with rows of windows and a light box on its west end, west of it the red-brown Gipfelbahn station
// with few openings, east of it the gondola's hall in red-brown over a light plaster storey under a red roof, light
// lower blocks before it. Each wall carries the look of the photograph it faces (at the heights the ground leaves it
// there); the walls neither shows are light grey plaster over a rubble-stone foot with some windows, a band of
// windows under the tallest roofs towards the valley.
// Second round, after web photographs (the piste below in winter, the institute from the south, the Berghaus at dusk and
// from the west, the complex from above in summer): the institute's skin on every face of its blocks (stone storeys
// with shuttered windows down to the slope, the panels and the larch storey under the roof, white storeys on the
// higher blocks), its emblem on the tower's light head, the Berghaus' other faces stone with its red ribbon of windows
// in timber, the station's blocks board-marked concrete with few large openings and the station's name, railings,
// masts and the weather mast on the roofs.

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
  base: 1086, // the lowest the walls reach (under the gallery's ground)
  // The skins' bands, world heights: `slf` the institute (the basement row from `floor`, two storeys of stone, a band
  // of panels, the larch storey, panels, then white storeys); `tower` rubble stone up to the concrete head; `parsenn`
  // the restaurant (a dark plinth under the terrace, the glazed floor, the lettering's timber band, the orange floor,
  // the parapet); `station` storeys of concrete from its floor
  slf: { floor: 1100.0, stone: 1102.2, storey: 3.1, solar1: 1108.4, larch: 1109.4, solar2: 1112.5, white: 1113.5, whiteStorey: 3.3 },
  tower: { head: 1112.0, storey: 3.1 },
  parsenn: { terrace: 1106.6, glazed: 1110.1, band: 1113.1, storey: 3.5, top: 1119.8 },
  // The north side's skins: yellow plaster, storeys from the institute's floor; the gondola hall's light plaster foot
  // under its red-brown upper storey
  yellow: { storey: 3.1 },
  redblock: { upper: 1110.5 },
  station: { floor: 1100.3, storey: 3.4 },
  // Where the photographs were taken: `track` on the Parsennbahn's track below the tunnel's portal, looking up it
  // (north-west); `north` on the slope north-west of the complex, looking south-east past the Schifer gondola's pylon, with
  // the Gipfelbahn's ropes leaving to the right (Wikimedia Commons, "Weissfluhjoch Bahnen", summer). The walls facing
  // one carry the part's `look` for it, the others the plain skin
  photo: { track: [-1903, -4000], north: [-2075, -4275] },
  // The volumes, each a roof over its outline (world x, z): `top` a flat roof's height or `roof` a plane
  // y = y0 + gx (x − X0) + gz (z − Z0) (`kink`: two planes, the higher one); `style` the skin, `look` the skins of its walls facing a photograph's spot (js/weissfluhjoch.js); `osm` the footprint
  // whose walls they stand in for (none: the module's own colliders); `windows: false` closed
  parts: [
    // the institute: its middle (batch 3), the strip towards the gondola's hall, its west end, the stair tower
    { id: 'slf-west', style: 'plain', look: { track: 'slf', north: 'yellow', other: 'slf' }, osm: 'w107675929', top: 1114.0,
      ring: [[-1976.9, -4136.9], [-1989.5, -4137.5], [-1990.2, -4128.0], [-1990.3, -4126.0], [-1992.8, -4126.3], [-1993.0, -4121.5], [-2001.8, -4123.0],
        [-2001.7, -4121.7], [-2003.5, -4121.9], [-2004.0, -4111.0], [-1977.7, -4119.7], [-1984.3, -4127.7], [-1977.3, -4127.4]] },
    { id: 'slf-link', style: 'plain', look: { track: 'slf', other: 'slf' }, osm: 'w107675929', top: 1114.25,
      ring: [[-1965.0, -4137.1], [-1971.2, -4136.6], [-1977.3, -4127.4], [-1951.7, -4131.5], [-1951.7, -4133.7], [-1954.5, -4133.3], [-1965.2, -4131.8]] },
    { id: 'slf-main', style: 'plain', look: { track: 'slf', north: 'yellow', other: 'slf' }, osm: 'w107675929', top: 1117.2, roofRail: true,
      antennas: [[0.12, 0.3, 6.0]], weatherMast: [0.93, 0.6, 9.0],
      ring: [[-1991.5, -4141.8], [-1991.7, -4137.6], [-1971.2, -4136.6], [-1970.6, -4148.6], [-1991.2, -4149.5], [-1991.3, -4147.0], [-1990.3, -4146.9], [-1990.6, -4141.8]] },
    { id: 'slf-north', style: 'plain', look: { track: 'slf', north: 'oxblood', other: 'slf' }, osm: 'w107675929', top: 1115.8,
      ring: [[-1988.6, -4152.4], [-1988.8, -4149.4], [-1991.2, -4149.5], [-1991.3, -4147.0], [-1994.0, -4147.1], [-1994.2, -4143.4], [-1997.2, -4143.6], [-1996.8, -4152.7]] },
    { id: 'slf-tower', style: 'plain', look: { track: 'slf', other: 'slf' }, osm: 'w107675929', top: 1123.7, antennas: [[0.3, 0.35, 7.5], [0.7, 0.6, 4.5]],
      ring: [[-1994.5, -4147.6], [-1994.8, -4141.4], [-1990.1, -4141.2], [-1989.8, -4147.4]] },
    // the Gipfelbahn's hall (batch 10, over batch 13): a roof falling east; the rope leaves through its west wall
    { id: 'gipfelbahn', style: 'plain', look: { track: 'slf', north: 'oxblood' }, osm: 'w107675929', roof: { y0: 1104.25, gx: -0.2778, gz: -0.0362 },
      ring: [[-1994.2, -4142.7], [-2003.3, -4143.9], [-2004.0, -4138.4], [-2005.3, -4128.8], [-2006.0, -4123.3], [-2004.5, -4121.8], [-2001.5, -4121.4],
        [-1992.7, -4121.2], [-1992.5, -4126.0], [-1990.1, -4125.7], [-1989.3, -4137.5], [-1991.7, -4137.6], [-1991.5, -4141.8], [-1994.3, -4141.9]] },
    // the pavilion behind the low wing (batch 15)
    { id: 'pavilion', style: 'plain', look: { track: 'slf', other: 'slf' }, osm: 'w107675929', top: 1110.1,
      ring: [[-1964.6, -4148.4], [-1965.0, -4136.6], [-1971.2, -4136.9], [-1970.7, -4148.5]] },
    // the low wing on the north side (batch 7)
    { id: 'terrace-wing', style: 'plain', look: { track: 'slf', other: 'slf' }, osm: 'w107675929', top: 1106.6,
      ring: [[-1962.8, -4155.2], [-1963.1, -4148.5], [-1970.6, -4148.4], [-1982.6, -4149.1], [-1982.5, -4156.1]] },
    // the Schifer gondola's hall (batch 12); the rope leaves through its north wall
    { id: 'gondola', style: 'plain', look: { track: 'slf', north: 'redblock' }, redRoof: true, osm: 'w107675929', top: 1116.8, antennas: [[0.5, 0.2, 3.5]],
      ring: [[-1962.5, -4162.6], [-1963.1, -4148.5], [-1964.6, -4148.5], [-1965.2, -4131.8], [-1953.5, -4133.5], [-1952.3, -4162.2]] },
    // the east block (batch 4), its long face towards the station
    { id: 'parsenn', style: 'plain', look: { track: 'slf', other: 'slf' }, osm: 'w107675929', top: 1117.9, roofRail: true, antennas: [[0.75, 0.45, 5.0]],
      ring: [[-1953.5, -4133.4], [-1952.4, -4161.0], [-1922.5, -4159.9], [-1922.8, -4153.0]] },
    // the Parsennbahn's top station and the buildings round it (`band`: a row of windows under the roof towards the
    // valley); over the track's end the restaurant (batch 2), east of it the stone tower with the head (batch 0)
    { id: 'station', style: 'plain', look: { track: 'parsenn' }, osm: 'w107675934', top: 1127.4, ring: [[-1922.2, -4076.8], [-1923.8, -4094.6], [-1948.0, -4092.4], [-1946.4, -4074.6]] },
    { id: 'station-west', style: 'plain', osm: 'w107675934', top: 1122.8,
      ring: [[-1925.6, -4094.3], [-1947.5, -4092.0], [-1946.0, -4076.3], [-1952.7, -4075.7], [-1952.6, -4074.3], [-1958.6, -4073.9], [-1961.0, -4097.3],
        [-1944.8, -4098.7], [-1944.6, -4097.5], [-1925.0, -4099.3]] },
    { id: 'station-step', style: 'plain', osm: 'w107675934', top: 1126.1,
      ring: [[-1939.0, -4092.9], [-1939.4, -4097.5], [-1943.7, -4097.1], [-1942.9, -4088.1], [-1940.7, -4088.3], [-1941.1, -4092.7]] },
    { id: 'station-top', style: 'plain', band: true, osm: 'w107675934', top: 1130.7, ring: [[-1940.1, -4083.0], [-1941.1, -4092.7], [-1923.5, -4094.5], [-1922.5, -4084.8]] },
    { id: 'station-south', style: 'plain', band: true, osm: 'w107675934', top: 1133.8,
      ring: [[-1922.5, -4099.0], [-1923.2, -4106.3], [-1945.8, -4104.3], [-1945.1, -4097.0], [-1939.4, -4097.5]] },
    { id: 'station-slab', style: 'plain', band: true, osm: 'w1526307047', top: 1138.3, antennas: [[0.5, 0.25, 7.0], [0.4, 0.7, 4.0]], roofRail: true, ring: [[-1958.3, -4073.8], [-1966.2, -4073.1], [-1968.8, -4102.1], [-1961.0, -4102.8]] },
    { id: 'station-east', style: 'plain', look: { track: 'parsenn', other: 'berghaus' }, top: 1119.8,
      ring: [[-1922.1, -4073.6], [-1912.8, -4072.4], [-1911.5, -4082.8], [-1915.1, -4083.5], [-1915.5, -4092.4], [-1911.6, -4092.3], [-1910.3, -4099.9],
        [-1923.3, -4101.5], [-1923.1, -4099.5], [-1925.0, -4099.3], [-1925.6, -4094.0], [-1924.3, -4094.1], [-1923.1, -4080.9], [-1922.2, -4081.0]] },
    { id: 'station-tower', style: 'plain', band: true, top: 1130.8, ring: [[-1915.3, -4090.1], [-1921.2, -4089.6], [-1922.1, -4099.3], [-1916.2, -4099.8]] },
    { id: 'station-annex', style: 'tower', head: 1121.5, top: 1128.7, ring: [[-1910.0, -4102.0], [-1911.6, -4092.2], [-1903.6, -4090.8], [-1901.9, -4100.7]] },
    // the institute's long block east of the stone tower with the emblem (11/1738/1048 batch 5; OSM's footprint
    // w25675180, named a sports club there): its windows from `sill` up (the photographs: four or five storeys of stone
    // over the slope), the panels and the larch storey under its roof; its set-back white top storey at the east end
    // (batch 5's higher roof), the white stair tower beside it (batch 3) and the tall white block behind (batch 4),
    // the white storeys' skin from `white` up
    { id: 'slf-block', style: 'plain', look: { track: 'slf', other: 'slf' }, osm: 'w25675180', top: 1134.05, sill: 1113.4, roofRail: true,
      antennas: [[0.2, 0.55, 5.5]], weatherMast: [0.55, 0.3, 8.0],
      ring: [[-1901.2, -4104.4], [-1901.8, -4104.5], [-1904.2, -4089.9], [-1878.1, -4085.4], [-1877.1, -4091.0], [-1877.6, -4091.1], [-1887.0, -4092.7],
        [-1886.4, -4096.1], [-1885.7, -4099.7], [-1901.5, -4102.4]] },
    { id: 'slf-top', style: 'plain', look: { other: 'slf' }, white: 1100, osm: 'w25675180', top: 1136.76, roofRail: true,
      ring: [[-1876.9, -4099.5], [-1885.5, -4100.9], [-1886.5, -4095.1], [-1877.9, -4093.6]] },
    { id: 'slf-stair', style: 'plain', look: { other: 'slf' }, white: 1100, osm: 'w25675180', top: 1139.07, antennas: [[0.5, 0.5, 4.0]],
      ring: [[-1886.8, -4096.6], [-1887.6, -4092.3], [-1876.2, -4090.4], [-1875.5, -4094.7]] },
    { id: 'slf-back', style: 'plain', look: { other: 'slf' }, white: 1100, osm: 'w25675180', top: 1145.89, roofRail: true, antennas: [[0.3, 0.5, 6.5], [0.8, 0.4, 3.5]],
      ring: [[-1880.5, -4098.4], [-1902.1, -4102.0], [-1900.5, -4110.9], [-1879.0, -4107.3]] },
    // the gallery over the funicular's last metres (11/1737/1047): roofs rising north, closed walls
    { id: 'gallery', style: 'plain', windows: false,
      roof: { y0: 1117.067, gx: -0.0754, gz: -0.2944, kink: { y0: 1119.846, gx: -0.0407, gz: -0.4057 } },
      ring: [[-1927.0, -4055.7], [-1919.8, -4057.2], [-1921.3, -4066.2], [-1921.6, -4068.3], [-1922.5, -4073.9], [-1923.0, -4077.3], [-1928.8, -4076.7], [-1928.0, -4069.4],
        [-1929.1, -4068.2]] },
    { id: 'gallery-end', style: 'plain', windows: false, roof: { y0: 1114.039, gx: -0.0568, gz: -0.2775 },
      ring: [[-1927.0, -4055.7], [-1925.4, -4047.9], [-1918.2, -4049.4], [-1919.8, -4057.2]] }
  ],
  // The restaurant's fronts towards the track (a on the left for someone before them): the station's south face with
  // the lettering on its timber band, and the building over the track's end east of it; the terrace on posts before
  // their glazed floor (`from`–`to` m along, `out` deep: the station's stops at the gallery); the glazed lookout on
  // the east building's roof at its south-east corner ([x, z] corners)
  front: {
    a: [-1946.4, -4074.6], b: [-1922.2, -4076.8],
    name: { from: 3.4, to: 13.8, y0: 1110.35, y1: 1112.95 }
  },
  decks: [
    { a: [-1946.4, -4074.6], b: [-1922.2, -4076.8], from: 0.4, to: 16.9, out: 3.0, posts: 3.3 },
    { a: [-1922.1, -4073.6], b: [-1912.8, -4072.4], from: 0.7, to: 9.1, out: 3.0, posts: 2.9 }
  ],
  lookout: { ring: [[-1920.5, -4074.5], [-1914.0, -4073.7], [-1913.2, -4079.5], [-1919.8, -4080.3]], height: 3.0 },
  // The stone tower's front towards the track: its head with the institute's emblem and name
  towerFront: { a: [-1911.6, -4092.2], b: [-1903.6, -4090.8], name: { from: 1.1, to: 7.0, y0: 1123.4, y1: 1126.3 } },
  // More lettering (a wall a → b of the part, `from`–`to` m along it, y0–y1; `cell` the atlas' cell): the emblem on the
  // light cube at the institute's west end (its south face, over the Gipfelbahn's roof), the station's name high on the
  // tallest block towards the track, BERGHAUS on the restaurant's stone band towards the east (guessed: the dusk
  // photograph shows it on the house's stone wall, not which)
  decals: [
    { part: 'station-slab', a: [-1966.2, -4073.1], b: [-1958.3, -4073.8], from: 1.25, to: 6.7, y0: 1130.0, y1: 1131.7, cell: 'sign' },
    { part: 'station-east', a: [-1912.8, -4072.4], b: [-1911.5, -4082.8], from: 0.7, to: 9.8, y0: 1110.8, y1: 1112.4, cell: 'berghaus' }
  ],
  // The track's way into the gallery over its last metres (its south wall, centred on the track; the bore itself is
  // js/tunnels.js', its portal ~40 m further down): a dark opening in a concrete frame
  portal: { a: [-1925.4, -4047.9], b: [-1918.2, -4049.4], half: 1.85, y0: 1092.45, y1: 1097.2 },
  // The ropes' openings: the Schifer gondola's in the gondola hall's north wall, the Gipfelbahn's in its hall's west
  // wall (centred on where the rope crosses the wall; js/bergbahnen.js LIFT_PORTALS draws the portal before them)
  openings: [
    { lift: 'Schiferbahn 2', a: [-1952.3, -4162.2], b: [-1962.5, -4162.6], half: 2.6, y0: 1104.2, y1: 1111.8 },
    { lift: 'Gipfelbahn', a: [-2003.3, -4143.9], b: [-2004.0, -4138.4], half: 2.6, y0: 1109.0, y1: 1117.6 }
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

/** Does a wall (its frame) face the spot the photograph was taken from? */
export function facesPhoto(F, which = 'track') {
  const [x, z] = onWall(F, F.len / 2), [px, pz] = WEISSFLUHJOCH.photo[which], dx = px - x, dz = pz - z, d = Math.hypot(dx, dz);
  return (F.n[0] * dx + F.n[1] * dz) / d > 0.3;
}

/** The skin of a part's wall: the part's look for the photograph the wall faces, else its `other` look or the plain
 *  one (the tower's stone all round) */
export function skinOf(part, F) {
  if (part.style === 'tower') return 'tower';
  for (const which of ['track', 'north']) if (part.look?.[which] && facesPhoto(F, which)) return part.look[which];
  return part.look?.other || 'plain';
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
