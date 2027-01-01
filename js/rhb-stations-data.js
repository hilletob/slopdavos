// Four small RhB stations on the line Davos – Filisur (js/rhb-stations.js): Davos Wolfgang, Davos Frauenkirch, Davos
// Glaris and Davos Monstein. Their outlines, roofs, floors, windows, doors, lettering and props. Pure data and frame
// maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D. Wolfgang 11/1760/1046 batch 3 (a block of 17.2 × 7.2 m, its flat top at y 76.8; batches 2
// and 7 are thin slabs at the platform's height along its long walls and stay in the tiles), Frauenkirch 11/1734/979
// batch 8, Glaris 11/1726/957 batch 3, Monstein 11/1717/927 batches 0 (the house) and 1 (the low annex on its north
// side, no OpenStreetMap building of its own). The outlines below are the surveyed walls at the ground; the three chalets'
// roofs are the survey's sloped triangles as they are (their eaves and verges), Wolfgang's low hipped roof is drawn here
// over its walls (the survey has it flat). Heights in the world frame (y = m a.s.l. − 1558).
// The look after photographs from a web search (reference only): Wolfgang from the platform's south-east end (its end
// wall with the name painted white between the floors, red shutters, the shingled walls, the canopy along the platform
// wall, the eave on its rafters), Frauenkirch from the car park on the south-west (the balcony gable with its name) and
// from the platform (the long wall, its clock, benches and eave brackets), Glaris from the platform's south end (the
// gable with its balcony of geraniums, the name, the bench, the ticket machine and the canopy along the track) and
// Monstein from the platform (the gable with its name board, the annex) and from along the track (the south-south-west
// eave side, green shutters). Sides no photo shows are guessed (see each station).
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';
import { filisurHouse } from './filisur-station-data.js';

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };

// --- Roofs ---------------------------------------------------------------------------------------------------------------
/** A low hipped roof over a four-cornered outline: eaves `over` m out at y `eave`, the ridge at `ridge` along the long
 *  axis (the hips at the ends): triangles [[x, y, z] × 3] */
export function hipRoof(ring, eave, ridge, over) {
  const r = outwardRing(ring);
  // the long axis: the longer of the first two walls
  const l0 = Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]), l1 = Math.hypot(r[2][0] - r[1][0], r[2][1] - r[1][1]);
  const q = l0 >= l1 ? r : [r[1], r[2], r[3], r[0]];
  const cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cz = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
  const L = Math.max(l0, l1) / 2 + over, W = Math.min(l0, l1) / 2 + over;
  const ux = (q[1][0] - q[0][0]) / Math.max(l0, l1), uz = (q[1][1] - q[0][1]) / Math.max(l0, l1);
  const nx = q[0][0] - q[3][0], nz = q[0][1] - q[3][1], nl = Math.hypot(nx, nz);
  const vx = nx / nl, vz = nz / nl; // (across, towards q[0]–q[1]'s side)
  const P = (a, b, y) => [cx + ux * a + vx * b, y, cz + uz * a + vz * b];
  const c0 = P(-L, W, eave), c1 = P(L, W, eave), c2 = P(L, -W, eave), c3 = P(-L, -W, eave);
  const r0 = P(-(L - W), 0, ridge), r1 = P(L - W, 0, ridge);
  return [[c0, c1, r1], [c0, r1, r0], [c2, c3, r0], [c2, r0, r1], [c1, c2, r1], [c3, c0, r0]].map(up);
}

/** A shed roof leaning on a wall: high along the line a → b (y `hi`, the roof on the side wallFrame(a, b) faces),
 *  falling to y `lo` `depth` m out, reaching s0–s1 along the line and `over` m further out */
export function shedRoof(a, b, { s0, s1, depth, hi, lo, over }) {
  const F = wallFrame(a, b), k = (hi - lo) / depth;
  const P = (s, o) => { const [x, z] = onWall(F, s, o); return [x, hi - k * o, z]; };
  const o1 = depth + over;
  return [[P(s0, 0), P(s1, 0), P(s1, o1)], [P(s0, 0), P(s1, o1), P(s0, o1)]].map(up);
}

/** A triangle turned to face up */
function up(t) {
  const [a, b, c] = t;
  const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
  return ny >= 0 ? t : [a, c, b];
}
/** The survey's triangles ([x, y, z] × 3, flat) turned to face up */
const tris = (list) => list.map((t) => up([t.slice(0, 3), t.slice(3, 6), t.slice(6, 9)]));

/** The roof's height over (x, z): the triangle under it, or null outside the roof */
export function roofY(roof, x, z) {
  for (const [a, b, c] of roof) {
    const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
    if (Math.abs(d) < 1e-9) continue;
    const l1 = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d;
    const l2 = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
    const l3 = 1 - l1 - l2;
    if (l1 >= -1e-6 && l2 >= -1e-6 && l3 >= -1e-6) return l1 * a[1] + l2 * b[1] + l3 * c[1];
  }
  return null;
}

/** The top of a wall a → b under its roof (`drop` m under the roof's surface): [[s, y], …], kinks only (sampled every
 *  10 cm, straight runs merged) */
export function wallTop(roof, a, b, drop) {
  const F = wallFrame(a, b), n = Math.max(2, Math.ceil(F.len / 0.1));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * F.len, [x, z] = onWall(F, s);
    // (a wall standing on the roof's very edge: the height a hair inside)
    let y = roofY(roof, x, z);
    if (y === null) { const [xi, zi] = onWall(F, s, -0.05); y = roofY(roof, xi, zi); }
    pts.push([s, y - drop]);
  }
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = out[out.length - 1], q = pts[i], r = pts[i + 1];
    const t = (q[0] - p[0]) / (r[0] - p[0]), y = p[1] + (r[1] - p[1]) * t;
    if (Math.abs(y - q[1]) > 0.01) out.push(q);
  }
  out.push(pts[pts.length - 1]);
  return out;
}
/** The wall top's height `s` m along it */
export function topAt(top, s) {
  for (let i = 0; i < top.length - 1; i++) {
    const [s0, y0] = top[i], [s1, y1] = top[i + 1];
    if (s <= s1 + 1e-9) return y0 + ((y1 - y0) * (Math.max(s, s0) - s0)) / Math.max(1e-9, s1 - s0);
  }
  return top[top.length - 1][1];
}

// --- The colours (linear) ------------------------------------------------------------------------------------------------
export const RED = [0.42, 0.035, 0.03], GREEN = [0.03, 0.2, 0.065];

// --- The stations ----------------------------------------------------------------------------------------------------------
// Each: its OpenStreetMap building, the swissBUILDINGS3D batches left out of the tiles, its floor (the survey's lowest
// ground), the plinth's height, its skin ('shingle': Wolfgang's small dark shingles; 'log': the chalets' logs), the
// shutters' colour. `parts`: the volumes, each its outline (world [x, z]) and its roof's triangles; `ground`: the union
// outline the player's walls stand on (js/landmarks.js SURVEYED_FOOTPRINTS). `walls`: the walls named by the way they
// face, [a, b] with a on the left for someone looking at it from outside, as outwardRing runs them. Openings: `s` the
// middle along the wall from a, `w` its width, y0–y1 over the floor; `sh` shutters ('open', 'shut'), `door` a door's
// colour. Lettering, signs and props by wall too.
const WOLFGANG_RING = [[1810.7, -4086.0], [1824.7, -4076.1], [1820.5, -4070.2], [1806.5, -4080.1]];
const MONSTEIN_MAIN = [[-5051.4, 9014.4], [-5046.8, 9016.9], [-5047.9, 9019.2], [-5046.2, 9020.0], [-5048.6, 9025.2], [-5055.1, 9022.0]];
// (the annex's wall on the house: on the house's north-north-east wall's line)
const MONSTEIN_ANNEX = [[-5046.8, 9016.9], [-5045.1, 9014.5], [-5048.7, 9012.8], [-5049.8, 9015.27]];

export const STATIONS = [
  {
    // Davos Wolfgang: a plain two-storey block in small dark shingles, a near-flat hipped roof on a wide eave of rafter
    // ends, red shutters; the canopy along the platform wall. The photos show the south-east end (the name painted
    // white between the floors, two windows with red shutters over a row of three) and the platform wall (north-east:
    // doors, the clock, small windows upstairs). Guessed: the south-west and north-west walls (windows like the end's).
    id: 'wolfgang', name: 'Davos Wolfgang', osm: 'w110996831',
    exclude: [{ x: 1815.7, z: -4078.1, r: 1.0 }], // (batch 3 only: the slabs' centre lies 1.4 m off)
    floor: 67.2, plinth: 0.5, skin: 'shingle', shutter: RED,
    parts: [{ id: 'house', ring: WOLFGANG_RING, roof: hipRoof(WOLFGANG_RING, 76.25, 76.8, 0.9) }],
    ground: [WOLFGANG_RING],
    walls: {
      sw: [[1806.5, -4080.1], [1820.5, -4070.2]],
      se: [[1820.5, -4070.2], [1824.7, -4076.1]], // the end with the name (the photos' front)
      ne: [[1824.7, -4076.1], [1810.7, -4086.0]], // the platform's wall
      nw: [[1810.7, -4086.0], [1806.5, -4080.1]]
    },
    rafters: 0.62, // the rafter ends under the eave, every … m
    openings: [
      // the end: two windows with shutters upstairs, three in a row below, the name between
      { wall: 'se', s: 2.3, w: 1.0, y0: 6.5, y1: 8.1, sh: 'open' }, { wall: 'se', s: 4.95, w: 1.0, y0: 6.5, y1: 8.1, sh: 'open' },
      { wall: 'se', s: 2.75, w: 1.1, y0: 2.4, y1: 4.0 }, { wall: 'se', s: 4.15, w: 1.1, y0: 2.4, y1: 4.0 }, { wall: 'se', s: 5.55, w: 1.1, y0: 2.4, y1: 4.0 },
      // the platform's wall: doors and windows under the canopy, small windows upstairs
      { wall: 'ne', s: 1.65, w: 0.7, y0: 1.3, y1: 2.7 }, { wall: 'ne', s: 2.75, w: 1.0, y0: 0.5, y1: 2.9, door: 'brown' },
      { wall: 'ne', s: 5.3, w: 1.0, y0: 0.5, y1: 2.9, door: 'brown' }, { wall: 'ne', s: 6.4, w: 0.6, y0: 1.4, y1: 2.7 },
      { wall: 'ne', s: 9.3, w: 1.3, y0: 0.5, y1: 3.0, door: 'brown' }, { wall: 'ne', s: 11.1, w: 1.0, y0: 1.3, y1: 2.8 },
      { wall: 'ne', s: 13.0, w: 1.0, y0: 1.3, y1: 2.8 }, { wall: 'ne', s: 15.3, w: 1.8, y0: 0.5, y1: 3.0, door: 'brown' },
      ...[1.6, 5.0, 8.4, 11.8, 15.2].map((s) => ({ wall: 'ne', s, w: 0.6, y0: 6.6, y1: 7.9 })),
      // guessed: the long wall away from the track and the north-west end
      ...[2.6, 6.0, 9.4, 12.8].flatMap((s) => [{ wall: 'sw', s, w: 1.0, y0: 6.5, y1: 8.1, sh: 'open' }, { wall: 'sw', s, w: 1.1, y0: 2.3, y1: 3.9 }]),
      { wall: 'sw', s: 15.6, w: 0.6, y0: 2.6, y1: 3.6 },
      { wall: 'nw', s: 2.3, w: 1.0, y0: 6.5, y1: 8.1, sh: 'open' }, { wall: 'nw', s: 4.95, w: 1.0, y0: 6.5, y1: 8.1, sh: 'open' },
      { wall: 'nw', s: 2.3, w: 1.1, y0: 2.3, y1: 3.9 }, { wall: 'nw', s: 5.0, w: 1.0, y0: 0.5, y1: 2.8, door: 'brown' }
    ],
    // the canopy along the platform's wall (y over the floor, `out` m: 2.2 m and more from the track's middle)
    canopies: [{ wall: 'ne', s0: 0.25, s1: 16.9, y: 4.7, out: 1.25 }],
    // lettering and signs from the atlas: s0–s1 along the wall, y0–y1 over the floor, `out` m before it
    signs: [
      { wall: 'se', key: 'wolfgang', s0: 1.85, s1: 5.05, y0: 5.0, y1: 5.4 },
      { wall: 'se', key: 'poster', s0: 0.35, s1: 1.25, y0: 2.3, y1: 3.75 },
      { wall: 'ne', key: 'clock', s0: 3.6, s1: 4.2, y0: 3.4, y1: 4.0 },
      { wall: 'ne', key: 'timetable', s0: 7.05, s1: 7.7, y0: 1.3, y1: 2.3 }, { wall: 'ne', key: 'poster', s0: 7.85, s1: 8.45, y0: 1.3, y1: 2.4 },
      { wall: 'ne', key: 'blueWolfgang', s0: 10.9, s1: 12.5, y0: 3.3, y1: 3.65 }
    ],
    benches: [{ wall: 'se', s0: 2.3, s1: 4.1, out: 0.55 }, { wall: 'ne', s0: 3.45, s1: 4.6, out: 0.45 }],
    machines: [{ wall: 'ne', s: 0.75, out: 0.05 }]
  },
  {
    // Davos Frauenkirch: the RhB chalet, dark logs, a steep gable roof on carved brackets, green shutters. The photos
    // show the south-west gable (the balcony across it over the waiting room's door, the name over the balcony's
    // windows, the ticket machine at its corner) and the platform's long wall (south-east: doors and windows, the
    // clock, benches). Guessed: the north-east end and the north-west wall on the slope.
    id: 'frauenkirch', name: 'Davos Frauenkirch', osm: 'w128029447',
    exclude: [{ x: -2198.6, z: 3282.2, r: 3 }],
    floor: -53.2, plinth: 0.6, skin: 'log', shutter: GREEN,
    parts: [{
      id: 'house',
      ring: [[-2190.7, 3280.1], [-2194.4, 3275.6], [-2206.3, 3284.9], [-2202.6, 3289.6]],
      roof: tris([
        [-2195.0, -45.9, 3272.6, -2192.8, -43.1, 3277.5, -2191.8, -43.1, 3276.7],
        [-2191.8, -43.1, 3276.7, -2192.8, -43.1, 3277.5, -2188.0, -45.9, 3281.6],
        [-2194.8, -45.9, 3286.9, -2188.0, -45.9, 3281.6, -2195.4, -45.5, 3286.1],
        [-2188.0, -45.9, 3281.6, -2192.8, -43.1, 3277.5, -2195.4, -45.5, 3286.1],
        [-2192.8, -43.1, 3277.5, -2204.8, -43.1, 3286.8, -2195.4, -45.5, 3286.1],
        [-2195.4, -45.5, 3286.1, -2204.8, -43.1, 3286.8, -2203.0, -45.5, 3292.0],
        [-2203.0, -45.5, 3292.0, -2204.8, -43.1, 3286.8, -2206.3, -43.1, 3288.0],
        [-2206.3, -43.1, 3288.0, -2204.8, -43.1, 3286.8, -2209.2, -45.5, 3284.4],
        [-2209.2, -45.5, 3284.4, -2204.8, -43.1, 3286.8, -2201.1, -45.5, 3278.2],
        [-2204.8, -43.1, 3286.8, -2192.8, -43.1, 3277.5, -2201.1, -45.5, 3278.2],
        [-2192.8, -43.1, 3277.5, -2195.0, -45.9, 3272.6, -2201.1, -45.5, 3278.2],
        [-2201.1, -45.5, 3278.2, -2195.0, -45.9, 3272.6, -2201.6, -45.9, 3277.6]
      ])
    }],
    walls: {
      ne: [[-2190.7, 3280.1], [-2194.4, 3275.6]],
      nw: [[-2194.4, 3275.6], [-2206.3, 3284.9]], // on the slope
      sw: [[-2206.3, 3284.9], [-2202.6, 3289.6]], // the balcony gable (the photos' front)
      se: [[-2202.6, 3289.6], [-2190.7, 3280.1]] // the platform's wall
    },
    corners: true, // the logs' ends at the corners
    openings: [
      // the gable: the waiting room's door and its barred window, two windows behind the balcony
      { wall: 'sw', s: 2.0, w: 1.0, y0: 0.6, y1: 2.85, door: 'brown' }, { wall: 'sw', s: 4.1, w: 0.8, y0: 1.2, y1: 2.6, bars: true },
      { wall: 'sw', s: 2.05, w: 0.75, y0: 4.6, y1: 5.9, sh: 'open' }, { wall: 'sw', s: 4.05, w: 0.75, y0: 4.6, y1: 5.9, sh: 'open' },
      // the platform's wall
      { wall: 'se', s: 1.6, w: 0.9, y0: 0.6, y1: 2.8, door: 'brown' }, { wall: 'se', s: 3.0, w: 1.0, y0: 1.0, y1: 2.7 },
      { wall: 'se', s: 5.6, w: 0.9, y0: 1.0, y1: 2.7 }, { wall: 'se', s: 6.7, w: 0.9, y0: 0.6, y1: 2.8, door: 'brown' },
      { wall: 'se', s: 10.0, w: 1.8, y0: 0.6, y1: 3.0, door: 'boards' }, { wall: 'se', s: 12.4, w: 0.9, y0: 1.1, y1: 2.6 },
      { wall: 'se', s: 14.0, w: 0.9, y0: 0.6, y1: 2.8, door: 'brown' },
      ...[3.0, 6.0, 9.5, 12.5].map((s) => ({ wall: 'se', s, w: 0.75, y0: 4.6, y1: 5.9, sh: 'open' })),
      // guessed: the end towards Davos and the wall on the slope (its ground floor's windows over the higher ground)
      { wall: 'ne', s: 2.0, w: 0.75, y0: 4.6, y1: 5.9, sh: 'open' }, { wall: 'ne', s: 3.85, w: 0.75, y0: 4.6, y1: 5.9, sh: 'open' },
      { wall: 'ne', s: 2.9, w: 0.9, y0: 0.6, y1: 2.8, door: 'boards' },
      ...[3.0, 6.0, 9.0, 12.0].map((s) => ({ wall: 'nw', s, w: 0.75, y0: 4.6, y1: 5.9, sh: 'open' })),
      ...[4.5, 7.5, 10.5].map((s) => ({ wall: 'nw', s, w: 0.8, y0: 2.0, y1: 3.1 }))
    ],
    // the balcony across the gable: its floor `y` over the floor, `out` m, s0–s1 along the wall; `band`: the cut-work
    // band along its rail
    balconies: [{ wall: 'sw', s0: -0.45, s1: 6.43, y: 3.65, out: 1.3, rail: 1.0, band: 'fretwork' }],
    // the brackets under the eaves: on a wall at s, from y0 (over the floor) up to the roof `out` m before it
    brackets: [
      ...[0.9, 4.4, 7.6, 10.9, 14.3].map((s) => ({ wall: 'se', s, y0: 6.0, out: 1.5 })),
      ...[0.9, 4.4, 7.6, 10.7, 14.2].map((s) => ({ wall: 'nw', s, y0: 6.0, out: 1.5 }))
    ],
    signs: [
      { wall: 'sw', key: 'frauenkirch', s0: 1.6, s1: 4.4, y0: 6.3, y1: 6.68 },
      { wall: 'se', key: 'clock', s0: 2.0, s1: 2.5, y0: 2.95, y1: 3.45, out: 0.12 },
      { wall: 'se', key: 'blueFrauenkirch', s0: 7.4, s1: 9.0, y0: 3.05, y1: 3.4 },
      { wall: 'se', key: 'timetable', s0: 4.05, s1: 4.75, y0: 1.2, y1: 2.2 }, { wall: 'se', key: 'poster', s0: 7.6, s1: 8.4, y0: 1.1, y1: 2.4 },
      { wall: 'se', key: 'poster', s0: 11.0, s1: 11.7, y0: 1.1, y1: 2.3 }
    ],
    benches: [{ wall: 'se', s0: 2.3, s1: 4.1, out: 0.55 }, { wall: 'se', s0: 7.5, s1: 9.3, out: 0.55 }],
    machines: [{ wall: 'sw', s: 5.3, out: 0.05 }]
  },
  {
    // Davos Glaris: a dark timber chalet under a wide gable whose east slope reaches down over the broader north part;
    // the photos show the south gable (the balcony with its geraniums across it, two windows with green shutters, the
    // name in the gable, the waiting room's door and window, the bench, the ticket machine) and the canopy along the
    // track's side. Guessed: the north part, the east and north walls. The north part's west wall stands 0.95 m back
    // from the survey's: OpenStreetMap's track (which the train follows, js/rhb.js) runs 1.5 m from it.
    id: 'glaris', name: 'Davos Glaris', osm: 'w116881280',
    exclude: [{ x: -3617.9, z: 5705.2, r: 3 }],
    floor: -103.87, plinth: 0.4, skin: 'log', shutter: GREEN,
    parts: [{
      id: 'house',
      ring: [[-3612.8, 5698.5], [-3613.8, 5704.4], [-3615.7, 5704.1], [-3617.2, 5713.6], [-3623.0, 5712.7], [-3621.5, 5703.2], [-3622.26, 5703.06], [-3621.26, 5697.16]],
      roof: tris([
        [-3616.4, -95.5, 5714.8, -3619.9, -93.7, 5713.2, -3620.1, -93.7, 5714.2],
        [-3620.1, -93.7, 5714.2, -3619.9, -93.7, 5713.2, -3624.2, -95.6, 5713.5],
        [-3624.2, -95.6, 5713.5, -3619.9, -93.7, 5713.2, -3622.6, -95.6, 5704.0],
        [-3619.9, -93.7, 5713.2, -3617.4, -93.7, 5697.8, -3622.6, -95.6, 5704.0],
        [-3624.3, -96.4, 5703.8, -3622.6, -95.6, 5704.0, -3623.0, -96.4, 5695.8],
        [-3622.6, -95.6, 5704.0, -3617.4, -93.7, 5697.8, -3623.0, -96.4, 5695.8],
        [-3623.0, -96.4, 5695.8, -3617.4, -93.7, 5697.8, -3617.2, -93.7, 5696.8],
        [-3617.2, -93.7, 5696.8, -3617.4, -93.7, 5697.8, -3611.7, -96.4, 5697.7],
        [-3612.9, -96.4, 5705.6, -3611.7, -96.4, 5697.7, -3614.9, -95.5, 5705.3],
        [-3611.7, -96.4, 5697.7, -3617.4, -93.7, 5697.8, -3614.9, -95.5, 5705.3],
        [-3617.4, -93.7, 5697.8, -3619.9, -93.7, 5713.2, -3614.9, -95.5, 5705.3],
        [-3619.9, -93.7, 5713.2, -3616.4, -95.5, 5714.8, -3614.9, -95.5, 5705.3]
      ])
    }],
    walls: {
      wn: [[-3621.26, 5697.16], [-3622.26, 5703.06]], // the north part's track side
      ws: [[-3621.5, 5703.2], [-3623.0, 5712.7]], // the south part's track side, under the canopy
      s: [[-3623.0, 5712.7], [-3617.2, 5713.6]], // the balcony gable (the photos' front)
      es: [[-3617.2, 5713.6], [-3615.7, 5704.1]],
      en: [[-3613.8, 5704.4], [-3612.8, 5698.5]],
      n: [[-3612.8, 5698.5], [-3621.26, 5697.16]]
    },
    corners: true,
    openings: [
      // the gable: the waiting room's window and door, the two windows over the balcony
      { wall: 's', s: 1.55, w: 0.95, y0: 0.9, y1: 2.5 }, { wall: 's', s: 3.85, w: 0.9, y0: 0.45, y1: 2.65, door: 'dark' },
      { wall: 's', s: 1.8, w: 0.75, y0: 4.55, y1: 5.7, sh: 'open' }, { wall: 's', s: 4.1, w: 0.75, y0: 4.55, y1: 5.7, sh: 'open' },
      // the track's side: the ticket office, doors; windows upstairs
      { wall: 'ws', s: 1.7, w: 1.0, y0: 0.9, y1: 2.5 }, { wall: 'ws', s: 3.5, w: 1.0, y0: 0.45, y1: 2.7, door: 'dark' },
      { wall: 'ws', s: 5.5, w: 1.2, y0: 0.9, y1: 2.5 }, { wall: 'ws', s: 7.3, w: 0.9, y0: 0.45, y1: 2.7, door: 'brown' },
      ...[2.0, 4.8, 7.6].map((s) => ({ wall: 'ws', s, w: 0.75, y0: 4.55, y1: 5.7, sh: 'open' })),
      // guessed: the north part (a goods room behind a wide door), the east and north walls
      { wall: 'wn', s: 3.0, w: 2.0, y0: 0.45, y1: 2.9, door: 'boards' }, { wall: 'wn', s: 1.6, w: 0.7, y0: 4.6, y1: 5.6, sh: 'open' },
      { wall: 'wn', s: 4.4, w: 0.7, y0: 4.6, y1: 5.6, sh: 'open' },
      ...[2.4, 4.9, 7.4].flatMap((s) => [{ wall: 'es', s, w: 0.9, y0: 1.0, y1: 2.5 }, { wall: 'es', s, w: 0.75, y0: 4.55, y1: 5.7, sh: 'open' }]),
      { wall: 'en', s: 3.0, w: 0.9, y0: 1.0, y1: 2.5 },
      { wall: 'n', s: 4.4, w: 1.6, y0: 0.45, y1: 2.8, door: 'boards' }, { wall: 'n', s: 2.4, w: 0.7, y0: 4.6, y1: 5.6, sh: 'open' },
      { wall: 'n', s: 6.4, w: 0.7, y0: 4.6, y1: 5.6, sh: 'open' }
    ],
    balconies: [{ wall: 's', s0: -0.3, s1: 6.17, y: 3.3, out: 0.9, rail: 1.05, band: null, flowers: true }],
    canopies: [{ wall: 'ws', s0: 0.0, s1: 9.62, y: 3.35, out: 0.9 }],
    signs: [
      { wall: 's', key: 'glaris', s0: 1.75, s1: 4.15, y0: 6.3, y1: 6.68 },
      { wall: 's', key: 'timetable', s0: 2.35, s1: 3.05, y0: 1.2, y1: 2.2 }, { wall: 's', key: 'post', s0: 0.35, s1: 0.75, y0: 1.0, y1: 1.5 },
      { wall: 'ws', key: 'clock', s0: 8.4, s1: 8.95, y0: 2.6, y1: 3.15 },
      { wall: 'ws', key: 'blueGlaris', s0: 4.4, s1: 6.0, y0: 2.85, y1: 3.2 },
      { wall: 'ws', key: 'poster', s0: 8.15, s1: 8.75, y0: 1.1, y1: 2.2 }
    ],
    benches: [{ wall: 's', s0: 1.1, s1: 3.0, out: 0.5 }, { wall: 'ws', s0: 0.5, s1: 2.3, out: 0.45 }],
    machines: [{ wall: 's', s: 5.05, out: 0.05 }]
  },
  {
    // Davos Monstein: a small log chalet, its gable towards the track with the name board between the floors, green
    // shutters, the roof's north-north-east slope drawn down low over a narrower bay; the low annex with its shed roof
    // against the north-north-east wall. The photos show the track's gable (the name board, two windows upstairs, the
    // double window below, the bench) and the south-south-west eave side from along the track. Guessed: the road's
    // gable (west-north-west), the north-north-east side, the annex's back.
    id: 'monstein', name: 'Davos Monstein', osm: 'w221134809',
    exclude: [{ x: -5050.7, z: 9019.7, r: 2.5 }, { x: -5047.3, z: 9014.9, r: 2.5 }],
    floor: -211.2, plinth: 0.7, skin: 'log', shutter: GREEN,
    parts: [
      {
        id: 'house', ring: MONSTEIN_MAIN,
        roof: tris([
          [-5044.9, -203.1, 9019.6, -5047.4, -201.6, 9022.5, -5046.5, -201.6, 9023.0],
          [-5046.5, -201.6, 9023.0, -5047.4, -201.6, 9022.5, -5048.2, -204.3, 9026.5],
          [-5048.2, -204.3, 9026.5, -5047.4, -201.6, 9022.5, -5056.5, -204.3, 9022.5],
          [-5047.4, -201.6, 9022.5, -5053.9, -201.6, 9019.4, -5056.5, -204.3, 9022.5],
          [-5056.5, -204.3, 9022.5, -5053.9, -201.6, 9019.4, -5054.8, -201.6, 9019.0],
          [-5054.8, -201.6, 9019.0, -5053.9, -201.6, 9019.4, -5051.9, -204.3, 9013.0],
          [-5045.3, -204.3, 9016.2, -5051.9, -204.3, 9013.0, -5046.6, -203.1, 9018.8],
          [-5051.9, -204.3, 9013.0, -5053.9, -201.6, 9019.4, -5046.6, -203.1, 9018.8],
          [-5053.9, -201.6, 9019.4, -5047.4, -201.6, 9022.5, -5046.6, -203.1, 9018.8],
          [-5047.4, -201.6, 9022.5, -5044.9, -203.1, 9019.6, -5046.6, -203.1, 9018.8]
        ])
      },
      // the annex: a shed roof leaning on the house, 4.2 m there and 3.1 m at its outer wall (the photos show it low;
      // the survey's flat top at 5.3 m lies under the house's eave)
      { id: 'annex', ring: MONSTEIN_ANNEX, against: [MONSTEIN_ANNEX[3], MONSTEIN_ANNEX[0]],
        roof: shedRoof(MONSTEIN_ANNEX[0], MONSTEIN_ANNEX[3], { s0: -0.7, s1: 3.98, depth: 2.92, hi: -211.2 + 4.2, lo: -211.2 + 3.1, over: 0.35 }) }
    ],
    ground: [[[-5055.1, 9022.0], [-5048.6, 9025.2], [-5046.2, 9020.0], [-5047.9, 9019.2], [-5046.8, 9016.9], [-5045.1, 9014.5], [-5048.7, 9012.8], [-5049.8, 9015.27], [-5051.4, 9014.4]]],
    walls: {
      ssw: [[-5055.1, 9022.0], [-5048.6, 9025.2]], // the eave side seen along the track
      ese: [[-5048.6, 9025.2], [-5046.2, 9020.0]], // the gable on the track (the photos' front)
      door: [[-5047.9, 9019.2], [-5046.8, 9016.9]], // the bay under the long slope, its door
      nne: [[-5046.8, 9016.9], [-5051.4, 9014.4]],
      wnw: [[-5051.4, 9014.4], [-5055.1, 9022.0]], // the road's gable
      annexEse: [[-5046.8, 9016.9], [-5045.1, 9014.5]],
      annexNne: [[-5045.1, 9014.5], [-5048.7, 9012.8]]
    },
    corners: true,
    openings: [
      // the track's gable: the double window, the two windows upstairs
      { wall: 'ese', s: 3.3, w: 1.35, y0: 1.3, y1: 2.65, sh: 'open' },
      { wall: 'ese', s: 2.05, w: 0.75, y0: 4.4, y1: 5.65, sh: 'open' }, { wall: 'ese', s: 4.35, w: 0.75, y0: 4.4, y1: 5.65, sh: 'open' },
      { wall: 'door', s: 1.3, w: 0.9, y0: 0.7, y1: 2.85, door: 'brown' },
      // the eave side: two windows on each floor, one upstairs shuttered
      { wall: 'ssw', s: 1.95, w: 0.75, y0: 1.4, y1: 2.65, sh: 'open' }, { wall: 'ssw', s: 5.2, w: 0.75, y0: 1.4, y1: 2.65, sh: 'open' },
      { wall: 'ssw', s: 1.95, w: 0.75, y0: 4.4, y1: 5.65, sh: 'open' }, { wall: 'ssw', s: 5.2, w: 0.75, y0: 4.4, y1: 5.65, sh: 'shut' },
      // guessed: the road's gable, the north-north-east side over the annex, the annex
      { wall: 'wnw', s: 3.4, w: 0.75, y0: 1.4, y1: 2.65, sh: 'open' }, { wall: 'wnw', s: 6.1, w: 0.75, y0: 1.4, y1: 2.65, sh: 'open' },
      { wall: 'wnw', s: 4.4, w: 0.75, y0: 4.4, y1: 5.65, sh: 'open' }, { wall: 'wnw', s: 6.6, w: 0.75, y0: 4.4, y1: 5.65, sh: 'open' },
      { wall: 'nne', s: 4.45, w: 0.7, y0: 4.6, y1: 5.6 },
      { wall: 'annexEse', s: 1.45, w: 0.85, y0: 0.7, y1: 2.7, door: 'boards' },
      { wall: 'annexNne', s: 2.0, w: 0.6, y0: 1.6, y1: 2.2 }
    ],
    signs: [
      { wall: 'ese', key: 'monstein', s0: 2.25, s1: 4.35, y0: 3.3, y1: 3.68, out: 0.05 },
      { wall: 'ese', key: 'blueMonstein', s0: 0.3, s1: 1.75, y0: 2.4, y1: 2.73 },
      { wall: 'annexEse', key: 'timetable', s0: 0.25, s1: 0.85, y0: 1.2, y1: 2.05 },
      { wall: 'annexEse', key: 'poster', s0: 2.05, s1: 2.65, y0: 1.2, y1: 2.15 }
    ],
    benches: [{ wall: 'ese', s0: 2.6, s1: 4.3, out: 0.5 }, { wall: 'ssw', s0: 2.7, s1: 4.4, out: 0.5 }],
    machines: [{ wall: 'ese', s: 5.2, out: 0.05 }]
  },
  filisurHouse(tris)
];

// (the union outline of a station with one part: that part's)
for (const st of STATIONS) if (!st.ground) st.ground = st.parts.map((p) => p.ring);

/** A station by id */
export const station = (id) => STATIONS.find((s) => s.id === id);
/** A named wall's frame */
export const frameOf = (st, wall) => wallFrame(...st.walls[wall]);
/** The part a named wall belongs to (the one whose outline runs along it) */
export function partOf(st, wall) {
  const [a, b] = st.walls[wall], near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.02;
  return st.parts.find((p) => { const r = outwardRing(p.ring); return r.some((q, i) => near(q, a) && near(r[(i + 1) % r.length], b)); }) || null;
}
/** A wall's top (the roof's underside `drop` under its surface) `s` m along it */
export function wallTopAt(st, wall, s, drop = 0.2) {
  const [a, b] = st.walls[wall];
  return topAt(wallTop(partOf(st, wall).roof, a, b, drop), s);
}

/** The distance from (x, z) to the nearest track (DAVOS_DATA.railways' lines, not in a tunnel) */
export function trackDistance(railways, x, z) {
  let best = Infinity;
  for (const r of railways) {
    if (r.tunnel) continue;
    const p = r.pts;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, L = dx * dx + dz * dz;
      const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0;
      best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
    }
  }
  return best;
}
