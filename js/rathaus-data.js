// The Rathaus of Davos (Berglistutz 1, 7270 Davos Platz; js/rathaus.js), the town hall beside St. Johann (whose tower is
// js/st-johann.js): its volumes, the floors' grids, the windows of its fronts, the murals, the entrance, the arms hung
// at the tower's corner. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1745/1007, batch 12, one building of 29.8 m from its lowest floor to the tower's
// roof): the roofs' outlines and heights below are its flat roofs, each a prism down under the ground; heights in the
// world frame (y = m a.s.l. − 1558, js/davos-frame.js). The street before the south front lies at y −5.2 (west) to −7.1
// (east, towards the church), the tower's west face at −5.0 to −6.5, the north side falls from −6.5 to −11.3 at the low
// wing's north-east corner. OpenStreetMap's footprint is w218974499 ("Rathaus Davos"; it leaves the low wing out).
// The look after photographs found on the web (municipality, press and stock sites; reference only): the south front
// seen head-on from the lane between the Hotel Alte Post and its west neighbour, St. Johann's tower to its right and the
// office block with the antennas to its left; the entrance close up; the tower's corner from the south-west, its west
// face with the communes' arms on their brackets and the front receding towards the church. Grey-beige roughcast over a
// sage-green plinth, small windows in light surrounds with brown sashes, the ground floor's barred; on the front a
// standing figure with a staff between two dogs, painted crowns over the second floor's windows, a leaping ibex on the
// tower; the tower half a storey off the main block's floors (its west face has the stair's staggered slits) and one
// floor over it, a flagpole and an antenna on its roof; the entrance under a round-arched window in a stepped stone
// surround, the name on a dark plate, three flags, the Davos arms painted left and right, steps up from the street.
// The north and east sides and the low wing are on no photograph: their windows are guessed (a regular row per floor).
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const RATHAUS = {
  // swissBUILDINGS3D's building (its centre): left out of the streamed tiles (St. Johann's nave, tower and porch are
  // other batches, 13 m and more off)
  exclude: { x: -572.5, z: 269, r: 3 },
  osm: 'w218974499',
  base: -12.5, // how far down the walls reach (the lowest ground, at the low wing's north-east corner, is −11.3)
  // The floors' feet of each grid (the main block's ground floor at the entrance's level, the tower's half a storey
  // higher: its stair), and the plinth's top on the fronts (the first floor's level)
  grids: {
    main: [-8.45, -4.9, -1.0, 2.55, 6.1, 9.65],
    tower: [-3.1, 0.8, 4.35, 7.9, 11.45, 15.0],
    wing: [-9.3, -5.9]
  },
  storey: 3.55,
  plinth: -1.0,
  // The volumes, each a flat roof at `top` over its outline (world x, z), its windows on `grid`'s floors
  parts: [
    // the main block: its south-east half on the street (the front), the middle, the north half, the west wing
    // behind the tower
    { id: 'front', top: 14.3, grid: 'main', ring: [[-561.6, 282.3], [-582.3, 276.2], [-566.6, 269.5], [-558.8, 271.6]] },
    { id: 'middle', top: 14.47, grid: 'main',
      ring: [[-579.5, 266.1], [-580.0, 266.0], [-579.6, 264.4], [-578.2, 264.8], [-566.6, 269.5], [-582.3, 276.2], [-581.2, 272.2], [-580.6, 269.9]] },
    { id: 'north', top: 14.7, grid: 'main', ring: [[-576.0, 255.5], [-578.2, 264.8], [-566.6, 269.5], [-563.7, 258.9]] },
    { id: 'west', top: 14.7, grid: 'main', ring: [[-579.5, 266.1], [-580.6, 269.9], [-587.8, 268.0], [-586.8, 264.1]] },
    // the tower at the south-west corner, a floor over the rest
    { id: 'tower', top: 18.47, grid: 'tower', ring: [[-580.6, 269.9], [-582.3, 276.2], [-589.5, 274.3], [-587.8, 268.0]] },
    // the low wing at the north-east corner, towards the church
    { id: 'wing', top: -1.97, grid: 'wing',
      ring: [[-555.7, 260.1], [-558.8, 271.6], [-566.6, 269.5], [-563.7, 258.9], [-564.2, 258.7], [-564.0, 257.9]] }
  ],
  // The window kinds: width, height (a window's `y` is its sill)
  kinds: {
    plain: [1.2, 1.4], barred: [1.5, 1.3], small: [0.42, 0.72], small2: [0.85, 1.3], wide: [1.8, 1.6], triple: [1.75, 1.45],
    tall: [1.4, 1.7], door: [0.95, 2.0], arch: [2.6, 2.25]
  },
  // The photographed walls (a on the left for someone standing before the wall): their windows [s along it, sill,
  // kind] and what is painted or hung on them
  fronts: {
    // the main block's front on the street (south): five window axes; the entrance under the arched window on the
    // second; the figure and the dogs between the third floor's windows, crowns over the second's
    main: {
      a: [-582.3, 276.2], b: [-561.6, 282.3],
      windows: [
        [2.3, -3.6, 'barred'], [10.9, -3.6, 'barred'], [14.8, -3.6, 'barred'], [18.8, -3.6, 'barred'],
        [2.3, -0.55, 'wide'], [10.9, -0.55, 'tall'], [14.8, -0.55, 'tall'], [18.8, -0.55, 'tall'], [6.7, -0.4, 'arch'],
        ...[2.3, 6.3, 10.9, 14.8, 18.8].flatMap((s) => [[s, 3.4, 'triple'], [s, 6.95, 'plain'], [s, 10.5, 'plain']])
      ],
      crowns: { floor: 3.4, over: [2.3, 6.3, 10.9, 14.8, 18.8] },
      murals: [
        { key: 'dog', s0: 3.1, s1: 5.5, y0: 6.95, y1: 8.15 },
        { key: 'figure', s0: 7.2, s1: 10.1, y0: 6.75, y1: 11.9 },
        { key: 'dog', s0: 11.65, s1: 14.05, y0: 6.95, y1: 8.15, mirror: true }
      ],
      // the entrance: the doors' middle, their width and top; the plate with the name; the arms painted beside it;
      // the steps up from the street (along the front, how far out)
      entrance: { s: 6.7, half: 1.45, top: -1.75, plate: [-1.55, -0.85, 1.85], arms: [4.2, 9.2], armsY: [-2.6, -1.8], steps: [3.2, 10.2, 1.3] }
    },
    // the tower's front on the street: the stair's landings half a storey up; the balcony on its first floor; the ibex
    // painted where its fourth floor has no window
    tower: {
      a: [-589.5, 274.3], b: [-582.3, 276.2],
      windows: [
        [1.9, -2.4, 'barred'], [5.2, -2.4, 'barred'], [2.1, 1.0, 'wide'], [5.3, 0.85, 'door'],
        ...[1.6, 3.7, 5.7].flatMap((s) => [[s, 4.5, 'small2'], [s, 8.1, 'small2']]), [4.3, 15.4, 'small']
      ],
      crowns: { floor: 8.1, over: [3.7], width: 1.4 },
      murals: [{ key: 'ibex', s0: 2.3, s1: 5.0, y0: 11.7, y1: 13.4 }],
      balcony: { s0: 4.1, s1: 6.5, out: 0.85, y: 0.8 }
    },
    // the tower's west face: the stair's slits high up, the arms hung near its south corner
    towerWest: {
      a: [-587.8, 268.0], b: [-589.5, 274.3],
      windows: [[3.0, 15.6, 'small'], [4.3, 13.2, 'small'], [1.5, 12.4, 'small']],
      // the four arms (atlas cells), each [s0, s1, y0, y1], out from the wall on a bracket
      arms: { out: 0.42, boards: [['arms1', 4.5, 5.9, 8.7, 11.0], ['arms2', 3.9, 5.3, 6.6, 8.9], ['arms3', 4.3, 5.7, 4.3, 6.6], ['arms4', 4.8, 6.2, 1.5, 4.3]] }
    },
    // the west wing's narrow face beside the tower: one slit under its roof
    westWing: { a: [-586.8, 264.1], b: [-587.8, 268.0], windows: [[3.2, 12.6, 'small']] }
  },
  // the tower's roof: the flagpole at its south-east corner, the antenna's mast at its north-west one (m in from the
  // corner, height)
  pole: { corner: [-582.3, 276.2], inset: 0.7, height: 7.5, flag: [1.5, 1.0] },
  antenna: { corner: [-587.8, 268.0], inset: 1.0, height: 6.0 }
};

const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
export const part = (id) => RATHAUS.parts.find((p) => p.id === id);

/** The part of the Rathaus a point lies on (the highest roof over it), or null */
export function partAt(x, z, skip = null) {
  let best = null;
  for (const p of RATHAUS.parts) if (p !== skip && pointInRing(p.ring, x, z) && (!best || p.top > best.top)) best = p;
  return best;
}

/** The photographed front a → b is (or null) */
export function frontOf(a, b) {
  for (const [key, f] of Object.entries(RATHAUS.fronts)) if (near(f.a, a) && near(f.b, b)) return key;
  return null;
}

/** A window's measures: { s, y, w, h, kind } */
const windowOf = (s, y, kind) => { const [w, h] = RATHAUS.kinds[kind]; return { s, y, w, h, kind }; };

/** The highest ground under a stretch s0–s1 of a wall (sampled half a metre before it) */
export function groundUnder(F, s0, s1, ground) {
  let hi = -Infinity;
  const n = Math.max(1, Math.ceil((s1 - s0) / 0.5));
  for (let i = 0; i <= n; i++) hi = Math.max(hi, ground(...onWall(F, s0 + ((s1 - s0) * i) / n, 0.5)));
  return hi;
}

// A wall not photographed: a window every 3.2 m from its middle (none closer than 0.7 m to an end) on each floor of
// its grid (barred on the lowest), those that fit between the foot and the roof
const BAY = 3.2;
function guessedWindows(F, grid, top) {
  const n = Math.floor((F.len + 0.6) / BAY), out = [];
  for (let i = 0; i < n; i++) {
    const s = F.len / 2 + (i - (n - 1) / 2) * BAY;
    for (const f of RATHAUS.grids[grid]) {
      const kind = grid === 'tower' ? 'small' : f < (grid === 'wing' ? -8 : -4) ? 'barred' : 'plain';
      const [w] = RATHAUS.kinds[kind];
      if (s - w / 2 < 0.7 || s + w / 2 > F.len - 0.7) continue;
      out.push(windowOf(s, f + (kind === 'barred' ? 1.3 : kind === 'small' ? 0.8 : 0.9), kind));
    }
  }
  return out;
}

/**
 * The walls to build, each { part, a, b, F, y0, y1, outer, front, foot, plinth, windows }: an outer wall from the base
 * up to its part's roof, or where the part rises over a neighbour, from the neighbour's roof up (`outer` false); `foot`
 * the highest ground before an outer wall (or the neighbour's roof), `plinth` the green plinth's top (null: none), the
 * windows those that clear the ground or the roof under them by 0.35 m and the roof over them by 0.5 m.
 * `ground(x, z)`: the terrain's height (js/terrain.js groundHeight).
 */
export function walls(ground) {
  const out = [];
  for (const p of RATHAUS.parts) {
    const ring = outwardRing(p.ring);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
      if (F.len < 0.05) continue;
      // what stands before it: a neighbour's roof at each of three points a step out, or nothing
      let nb = Infinity, free = false;
      for (const t of [0.2, 0.5, 0.8]) {
        const q = partAt(...onWall(F, F.len * t, 0.3), p);
        if (!q) free = true; else nb = Math.min(nb, q.top);
      }
      if (!free && nb >= p.top - 0.05) continue;
      const outer = free, y0 = outer ? RATHAUS.base : nb;
      const foot = outer ? groundUnder(F, 0, F.len, ground) : nb;
      // the plinth up to the floor line nearest five metres over the highest ground (the fronts': the first floor's)
      let plinth = null;
      if (outer) {
        const fl = RATHAUS.grids.main.filter((f) => f <= foot + 5.0);
        plinth = Math.min(fl.length ? fl[fl.length - 1] : foot + 1, p.top - 2.5);
        if (plinth < foot + 0.4) plinth = null;
      }
      const front = frontOf(a, b);
      const list = front ? RATHAUS.fronts[front].windows.map(([s, y, k]) => windowOf(s, y, k)) : guessedWindows(F, p.grid, p.top);
      const windows = list.filter((w) => {
        const under = outer ? groundUnder(F, w.s - w.w / 2, w.s + w.w / 2, ground) : nb;
        return w.y > under + 0.35 && w.y + w.h < p.top - 0.5;
      });
      out.push({ part: p.id, a, b, F, y0, y1: p.top, outer, front, foot, plinth, windows });
    }
  }
  return out;
}

/** The roofs' edges that get the dark cornice: every edge of a part not under a neighbour as high or higher */
export function corniceEdges() {
  const out = [];
  for (const p of RATHAUS.parts) {
    const ring = outwardRing(p.ring);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
      if (F.len < 0.3) continue;
      const q = partAt(...onWall(F, F.len / 2, 0.3), p);
      if (q && q.top >= p.top - 0.3) continue;
      out.push({ part: p.id, F, top: p.top });
    }
  }
  return out;
}

/** A point on a roof's corner `inset` m in along its diagonal towards the part's middle */
export function onRoofCorner(corner, partId, inset) {
  const r = part(partId).ring;
  const cx = r.reduce((s, q) => s + q[0], 0) / r.length, cz = r.reduce((s, q) => s + q[1], 0) / r.length;
  const dx = cx - corner[0], dz = cz - corner[1], l = Math.hypot(dx, dz);
  return [corner[0] + (dx / l) * inset * Math.SQRT2, corner[1] + (dz / l) * inset * Math.SQRT2];
}

/** The outlines the walls stand on at the ground (js/landmarks.js SURVEYED_FOOTPRINTS): every part's */
export const groundOutlines = () => RATHAUS.parts.map((p) => p.ring);

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
