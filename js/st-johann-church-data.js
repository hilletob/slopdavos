// The church of St. Johann in Davos Platz beside its tower (js/st-johann-data.js; js/st-johann-church.js): the nave, the
// choir, the small old tower, the lean-tos, the gabled house towards the Rathaus, the churchyard on its rubble wall. Pure
// data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1745/1007, batches 0, 2, 7, 8, 10, 11), its heights brought to swissSURFACE3D's (the
// nave's ridge at 12.0, the choir's at 7.0, the small spire's tip at 26). The look after photographs on Wikimedia Commons:
// from across the valley and from the Rathaus ("Davos – reformierte Kirche St. Johann - panoramio"), from the east
// ("Davos-kirche-st-johann", "-b"; "St. Johann Davos 2022-09-25 02" to "05"): tan render over quoins, a dark green roof of
// standing seams, five round-arched windows over five pairs of small ones on the south side, pointed windows in the choir,
// the small tower of rubble stone under a crown of dark boards and a shingled spire, the churchyard's wall. The north side
// was seen only by the small tower, the house towards the Rathaus only from the south: the rest of them is guessed.
import { ST_JOHANN } from './st-johann-data.js';
import { pointInRing, wallFrame } from './spital-data.js';

/** The world's [x, z] of (a, b): metres from the tower's middle along the nave (to the east) and across it (to the south) */
export function at(a, b) {
  const [cx, cz] = ST_JOHANN.centre, [ux, uz] = ST_JOHANN.along;
  return [cx + a * ux - b * uz, cz + a * uz + b * ux];
}
/** The frame of a wall from p to q ([a, b]), left to right for someone before it */
export const wallOf = (p, q) => wallFrame(at(...p), at(...q));

export const CHURCH = {
  exclude: [
    { x: -539.3, z: 282.3, r: 1 }, { x: -552.3, z: 275.8, r: 1 }, { x: -551.1, z: 267.4, r: 1 }, { x: -543.2, z: 282.4, r: 1 }, { x: -557.4, z: 280.1, r: 1 }
  ],
  base: -9, // how far down the walls reach
  nave: { a: [-0.9, 19.9], b: [-9.35, 10.55], ridge: [0.2, 12.0], south: [11.5, 1.1], north: [-10.3, 1.7], over: [-1.45, 20.7] },
  // the choir: its walls from the nave's gable round to it, its eaves, its ridge
  choir: {
    walls: [[19.9, 3.5], [25, 3.5], [27.4, 1.5], [27.4, -1.9], [25, -3.9], [19.9, -3.9]], top: 0.95,
    eaves: [[19.9, 4.3], [25.3, 4.3], [28.15, 1.85], [28.15, -2.25], [25.3, -4.7], [19.9, -4.7]], y: 0.3, ridge: [25.2, -0.2, 7.0]
  },
  turret: {
    a: [16.05, 20.85], b: [-9.3, -4.5], top: 8.3, middle: [18.45, -6.9],
    crown: { r: 2.68, foot: 7.9, top: 11.15 }, // (r: to the middle of its sides)
    spire: [[11.0, 3.35], [11.75, 2.6], [13.1, 1.75], [17.5, 1.08], [22, 0.5], [26, 0]], rod: 28.1
  },
  // the low parts: their walls, the roof's height over (a, b) — a plane or two —, the roof's outline
  vestry: { a: [20.85, 23.4], b: [-8.9, -3.95], roof: [20.85, -1.7, 23.9, -4.0] },
  cellar: { a: [23.4, 25.7], b: [-8.6, -5.2], roof: [23.4, -4.2, 26.1, -5.1] },
  porch: { a: [19.9, 22.6], b: [4.3, 7.3], roof: [19.9, -3.1, 23.1, -4.7] },
  link: { a: [-9.8, -4.9], b: [-2.6, 6.9], ridge: [-7.35, 1.8], eaves: 0.25, over: 0.45 },
  corner: { a: [-4.9, -0.9], b: [3.95, 10.4], eaves: -1.1, top: 0.95, over: 0.55, slope: 2.7 },
  north: { a: [-7, -0.9], b: [-8.9, -2.6], eaves: -2.7, top: -0.6, over: 0.5, slope: 2.4 },
  // the churchyard: the wall's outer line (from the gate round to the Rathaus' wing), its thickness, how high it stands over the yard
  yard: {
    wall: [[-570.4, 290.9], [-535.2, 299.9], [-527.2, 296.6], [-517, 291.1], [-516.2, 289.5], [-515.7, 282.8], [-519.4, 275.5], [-527.2, 269.4], [-540.6, 264.8], [-544.4, 264.8], [-549.3, 266.6], [-557.4, 267.1]],
    thick: 0.6, parapet: 0.95, west: [[-563.4, 275], [-562, 283], [-576, 279.2], [-578, 288.8]]
  }
};

/** The churchyard's outline (world [x, z]): inside its wall, and the way in from the Rathaus' front */
export const yardRing = () => [...CHURCH.yard.wall, ...CHURCH.yard.west];
/** The churchyard's level at x (swissSURFACE3D: −5.5 by the Rathaus, −7 behind the choir) */
export const yardLevel = (x) => Math.max(-7, Math.min(-5.5, -5.5 - (x + 572) * 0.031));
/** The churchyard's height over the ground `g` at (x, z): its level, running out into the ground at the way in */
export function yardHeight(x, z, g) {
  const t = Math.max(0, Math.min(1, (x + 578) / 10)), y = g + (yardLevel(x) - g) * t;
  return Math.max(y, g + 0.03);
}

/** The height of the nave's roof at b (its surface) */
export function naveRoof(b) {
  const { ridge: [rb, ry], south, north } = CHURCH.nave, [eb, ey] = b > rb ? south : north;
  return ry + ((ey - ry) * (b - rb)) / (eb - rb);
}
const box = ({ a: [a0, a1], b: [b0, b1] }) => [at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1)];
/** The outlines the walls stand on (world [x, z]): the player's walls (js/landmarks.js) */
export function groundOutlines() {
  const C = CHURCH, h = ST_JOHANN.half;
  return [box(C.nave), C.choir.walls.map((p) => at(...p)), box(C.turret), box(C.vestry), box(C.cellar), box(C.porch), box(C.link), box(C.corner), box(C.north), box({ a: [-h, h], b: [-h, h] })];
}
export const inYard = (x, z) => pointInRing(yardRing(), x, z);

/**
 * The openings: `on` the wall's foot from p to q ([a, b]), left to right for someone before it, and in it
 * [s along it, sill, width, height, kind]: round, pointed, rect, small (a louvre), blind (a niche), gate (a dark arch).
 */
const pair = (s) => [[s - 0.36, -5.35, 0.42, 0.85, 'round'], [s + 0.36, -5.35, 0.42, 0.85, 'round']];
const N = CHURCH.nave;
export const WALLS = {
  south: { on: [[N.a[0], N.b[1]], [N.a[1], N.b[1]]], holes: [2.1, 6, 10.2, 14.4, 18.2].flatMap((s) => [[s, -2.6, 1.0, 2.95, 'round'], ...pair(s)]) },
  north: { on: [[N.a[1], N.b[0]], [N.a[0], N.b[0]]], holes: [6.4, 10.2, 14.1].map((s) => [s, -2.4, 1.0, 2.95, 'round']) },
  east: { on: [[N.a[1], N.b[1]], [N.a[1], N.b[0]]], holes: [[10.4, 9.0, 0.8, 0.85, 'small']] },
  west: { on: [[N.a[0], N.b[0]], [N.a[0], N.b[1]]], holes: [[14.6, 4.2, 0.7, 0.8, 'small']] },
  choir: [[2.7, -5.0, 0.95, 2.9, 'pointed'], [1.56, -5.0, 0.95, 2.9, 'pointed'], [1.7, -5.0, 0.95, 2.9, 'pointed'], [1.56, -5.0, 0.95, 2.9, 'pointed'], [2.4, -5.0, 0.95, 2.9, 'pointed']], // (its walls from the south round to the north)
  link: { on: [[CHURCH.link.a[0], CHURCH.link.b[1]], [CHURCH.link.a[1], CHURCH.link.b[1]]], holes: [[1.3, -2.55, 1.15, 1.75, 'rect'], [3.6, -2.55, 1.15, 1.75, 'rect'], [2.45, 0.1, 0.42, 0.6, 'small'], [1.3, -5.7, 1.6, 2.1, 'gate'], [3.6, -5.7, 1.6, 2.1, 'gate']] },
  corner: { on: [[CHURCH.corner.a[0], CHURCH.corner.b[1]], [CHURCH.corner.a[1], CHURCH.corner.b[1]]], holes: [[0.95, -4.6, 0.75, 2.4, 'round'], [2.2, -5.3, 0.95, 3.0, 'blind'], [3.35, -5.3, 0.95, 3.0, 'blind']] }
};

/** An opening's outline ([s, y], anticlockwise from its left foot), `grow` m larger all round */
export function outline([s, y, w, h, kind], grow = 0, n = 5) {
  const r = w / 2, R = r + grow, foot = kind === 'gate' ? y : y - grow, out = [[s - R, foot], [s + R, foot]];
  if (kind === 'rect' || kind === 'small') return [...out, [s + R, y + h + grow], [s - R, y + h + grow]];
  if (kind === 'pointed') {
    // two arcs of the opening's width, each about the other side's springing
    const spring = y + h - w * 0.866, Q = w + grow, end = Math.acos(r / Q);
    for (let i = 0; i <= n; i++) { const t = (end * i) / n; out.push([s - r + Q * Math.cos(t), spring + Q * Math.sin(t)]); }
    for (let i = n - 1; i >= 0; i--) { const t = (end * i) / n; out.push([s + r - Q * Math.cos(t), spring + Q * Math.sin(t)]); }
    return out;
  }
  for (let i = 0; i <= n * 2; i++) { const t = (Math.PI * i) / (n * 2); out.push([s + R * Math.cos(t), y + h - r + R * Math.sin(t)]); }
  return out;
}
