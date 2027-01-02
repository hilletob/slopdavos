// js/parsenn-rooms-data.js — the Parsennbahn's three stations inside: Davos Dorf, Höhenweg, Weissfluhjoch (pure data, laid out
// with js/rooms.js; js/parsenn-rooms.js builds them).
//
// What is known: the tracks (js/funicular-track.js), the buildings (the three stations' own data), and on the Weissfluhjoch
// OpenStreetMap's ways under the ground: from the funicular's end to the door on the terrace (w29257604, w29257591), on to the
// Gipfelbahn, and off it to the Schiferbahn (w318274788) and out to the yard. The halls after photographs on Wikimedia Commons
// («Parsenn Bahn 01»–«19»): broad stairs on both sides of the train with a yellow edge on every step, white walls over a
// turquoise dado, strip lights along the white ceiling, a masonry vault where the tunnel begins; the door «WEISSFLUHJOCH 2663»
// between piers of field stones, red frames, behind it a low hall on dark red columns with spreading heads.
// What is not, and laid out freely: the ticket hall and the way to the train in Davos Dorf, the passage between the sections
// at the Höhenweg, the stairs up to the restaurants, and how those are furnished.
import { BERGBAHNEN } from './bergbahnen-data.js';
import { funicularTrack } from './funicular-track.js';
import { onWall, wallFrame } from './spital-data.js';
import { DECK, FLOOR, HOEHENWEG } from './hoehenweg-data.js';
import { PARSENNBAHN_TAL } from './parsennbahn-tal-data.js';

export const LOWER = 'Parsennbahn|2200', UPPER = 'Parsennbahn|1160';
const trackOf = (id) => funicularTrack(BERGBAHNEN.funiculars.find((f) => f.id === id))[0].map((p) => [p.x, p.z, p.y]);
const cumOf = (p) => { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return c; };
/** The stretch of a track [from, to] m along it (its own points and the two ends) */
function stretch(p, from, to) {
  const c = cumOf(p), at = (s) => { let i = c.findIndex((v) => v >= s); if (i < 1) i = s <= 0 ? 1 : p.length - 1; const t = (s - c[i - 1]) / (c[i] - c[i - 1]); return p[i].map((v, k) => p[i - 1][k] + (v - p[i - 1][k]) * t); };
  return [at(from), ...p.filter((_, i) => c[i] > from + 0.4 && c[i] < to - 0.4), at(to)];
}
/** The frame at a track's end: at(along, right) [x, z]; `along` m on from the end (out of the line), `right` of the way out */
function frameAt(end, before) {
  const L = Math.hypot(end[0] - before[0], end[1] - before[1]), d = [(end[0] - before[0]) / L, (end[1] - before[1]) / L];
  return (along, right) => [end[0] + d[0] * along - d[1] * right, end[1] + d[1] * along + d[0] * right];
}
const way = (pts, y) => pts.map((p) => [p[0], p[1], y]);

// How things look: linear colours
export const LOOKS = {
  hall: { wall: [0.62, 0.62, 0.6], dado: [1.3, [0.1, 0.27, 0.33]], floor: [0.3, 0.295, 0.285], ceil: [0.6, 0.6, 0.58] },
  lobby: { wall: [0.6, 0.58, 0.53], dado: [1.15, [0.3, 0.17, 0.08]], floor: [0.19, 0.185, 0.18], ceil: [0.5, 0.49, 0.46], tiles: 1 },
  passage: { wall: [0.56, 0.56, 0.54], dado: [1.2, [0.1, 0.27, 0.33]], floor: [0.24, 0.235, 0.225], ceil: [0.5, 0.5, 0.49] },
  joch: { wall: [0.58, 0.57, 0.54], dado: [1.0, [0.27, 0.15, 0.08]], floor: [0.16, 0.15, 0.145], ceil: [0.56, 0.56, 0.54], tiles: 1 },
  works: { wall: [0.4, 0.395, 0.38], dado: null, floor: [0.23, 0.225, 0.215], ceil: [0.34, 0.335, 0.32] },
  dining: { wall: [0.44, 0.27, 0.14], dado: [0.95, [0.3, 0.17, 0.08]], floor: [0.27, 0.16, 0.085], ceil: [0.5, 0.33, 0.18], boards: 1 },
  pit: { wall: [0.5, 0.5, 0.485], dado: null, floor: [0.2, 0.195, 0.19], ceil: [0.6, 0.6, 0.58] }
};
const EDGE = 1.5, PLAT = 0.95, HALL = 6; // m: the platforms' edge from the track's middle; over the rails; the hall's ceiling over them

/** The platforms on both sides of a train, and the pit between them */
function trainHall(id, track, { left, right, top, open, high = HALL }) { // (`open`: the end where the track runs on)
  const base = { clear: high - PLAT, up: PLAT, steps: true, look: 'hall', top, hall: id, open: [open], platform: true };
  return [
    { id: `${id}-pit`, path: track, side: [-EDGE, EDGE], up: -0.25, clear: high + 0.25, top, look: 'pit', pit: true, open: [open], hall: id },
    { id: `${id}-right`, path: track, side: [EDGE, right], ...base },
    { id: `${id}-left`, path: track, side: [left, -EDGE], ...base }
  ];
}

// --- Davos Dorf ---------------------------------------------------------------------------------------------------------
function davosDorf() {
  const F = wallFrame(PARSENNBAHN_TAL.shop.a, PARSENNBAHN_TAL.shop.b), P = (s, q) => onWall(F, s, -q); // (s along the Promenade, q in behind its front)
  const lower = trackOf(LOWER), tail = frameAt(lower[0], lower[1]), y = -2.05, low = lower[0][2] + PLAT, top = 1.6;
  const track = stretch(lower, 0, 27.6), rect = (s0, s1, q0, q1) => [P(s0, q0), P(s1, q0), P(s1, q1), P(s0, q1)];
  // (the gallery runs beside the platform at the street's level, back from it to the ticket hall: right of the track uphill is left of the way out)
  const gallery = [[...tail(9.2, 0), y], ...way(stretch(lower, 0, 10.6), y)];
  return {
    id: 'davos-dorf', name: 'Davos Dorf', track, end: { line: LOWER, s: 27.6, dir: 1, left: -3.8, right: 5.6, top },
    rooms: [
      { id: 'door-pavilion', path: [[...P(39, 1.75), y], [...P(39, 2.75), y]], side: [-1.95, 1.95], clear: 2.6, look: 'lobby', open: [0], gate: 'glass' },
      { id: 'door-front', path: [[...P(31.6, 1.75), y], [...P(31.6, 2.75), y]], side: [-2.3, 2.3], clear: 2.6, look: 'lobby', open: [0], gate: 'glass' },
      { id: 'tickets', ring: rect(27.2, 41.0, 2.7, 11.5), y, top: 1.35, look: 'lobby' },
      { id: 'queue', ring: rect(13.6, 27.25, 6.6, 11.5), y, top: 1.35, look: 'hall' },
      { id: 'gallery', path: gallery, side: [5.6, 8.9], clear: 3.2, top: 1.4, look: 'hall' },
      { id: 'foot', path: [[...tail(3.9, 0), low], [...tail(-0.05, 0), low]], side: [-3.8, 5.6], clear: 5, top, look: 'hall' },
      ...trainHall(LOWER, track, { left: -3.8, right: 5.6, top, open: 1 })
    ],
    signs: [
      { cell: 'davos', at: [...P(33.9, 11.42), 0.55], n: [F.n[0], F.n[1]], w: 5.6, h: 0.7 },
      { cell: 'kasse', at: [...P(33.9, 10.35), 0.12], n: [F.n[0], F.n[1]], w: 2.6, h: 0.42 },
      { cell: 'zurbahn', at: [...P(27.5, 9.0), 0.75], n: [F.u[0], F.u[1]], w: 3.2, h: 0.5, hang: true },
      { cell: 'zurbahn2', at: [...P(15.6, 11.9), 0.75], n: [F.n[0], F.n[1]], w: 2.4, h: 0.38, hang: true },
      { cell: 'karte', at: [...P(20.4, 11.44), -0.35], n: [F.n[0], F.n[1]], w: 4.6, h: 2.1 },
      { cell: 'ausgang', at: [...P(27.0, 9.0), 0.75], n: [-F.u[0], -F.u[1]], w: 2.4, h: 0.38, hang: true },
      { cell: 'hinweis', at: [...P(40.94, 7), -0.45], n: [-F.u[0], -F.u[1]], w: 2.4, h: 1.8 }
    ],
    counter: { a: P(29.8, 10.2), b: P(38.0, 10.2), y, desks: 4 },
    lanes: { at: P, y, s: [15.2, 24.6], q: [8.7, 10.1], gates: 25.9 },
    lamps: 3.2,
    people: [ // (in the queue, at the counter, on their way: [s, q, looking towards (s, q)])
      ...[[24.2, 9.3, 20, 9.3], [22.9, 9.5, 20, 9.4], [21.4, 9.2, 18, 9.3], [20.3, 9.45, 18, 9.4], [18.7, 9.25, 15, 9.3], [17.5, 9.4, 15, 9.3], [16.0, 9.3, 15, 8.5]].map(([s, q, a, b]) => ({ at: P(s, q), to: P(a, b), y, queue: true })),
      ...[[36.1, 9.0, 36.1, 11], [33.1, 9.1, 33.1, 11], [33.9, 8.1, 33.2, 9.5]].map(([s, q, a, b]) => ({ at: P(s, q), to: P(a, b), y })),
      ...[[35, 11.0], [32, 11.0]].map(([s, q]) => ({ at: P(s, q), to: P(s, 5), y, staff: true })),
      ...[[38.6, 5.2, 37.6, 5.6], [37.5, 5.9, 38.6, 5.3]].map(([s, q, a, b]) => ({ at: P(s, q), to: P(a, b), y }))
    ]
  };
}

// --- Höhenweg -----------------------------------------------------------------------------------------------------------
function hoehenweg() {
  const lower = trackOf(LOWER), upper = trackOf(UPPER), L = cumOf(lower).at(-1);
  const A = stretch(lower, L - HOEHENWEG.mouth.hall, L), B = stretch(upper, 0, 25.4), U = frameAt(upper[0], upper[1]), G = (along, right) => U(-along, -right); // (along the upper track from its foot, right of it uphill)
  const y = 660.3, dine = FLOOR, over = 665.05, high = 4.9, foot = upper[0][2] + PLAT, mid = upper[0][2] + 0.153 * 2.3 + PLAT;
  const p = (along, right, h) => [...G(along, right), h];
  return {
    id: 'hoehenweg', name: 'Höhenweg', ends: [{ line: LOWER, pts: A, left: -2.6, right: 3.5 }, { line: UPPER, pts: B, left: -3.0, right: 5.2 }],
    rooms: [
      ...trainHall(LOWER + '|top', A, { left: -2.6, right: 3.5, open: 0, high }),
      ...trainHall(UPPER, B, { left: -3.0, right: 5.2, open: 1, high }),
      // the lower train's end, and from there across to the upper train's platform
      { id: 'change', ring: [G(17.0, 5.2), G(24.2, 5.2), G(24.2, 15.2), G(15.95, 15.2), G(15.95, 7.3), G(17.0, 7.3)], y, top: 664.9, look: 'hall' },
      { id: 'foot-upper', path: [p(-2.4, 0, foot), p(0.05, 0, foot)], side: [-3.0, 5.2], clear: 4, look: 'hall' },
      // out to the north, through the lean-to
      { id: 'door-north', path: [p(24.1, 10.4, y), p(25.4, 10.4, y), p(28.9, 10.4, 660.75)], side: [-1.3, 1.3], clear: 2.5, look: 'passage', open: [1], gate: 'red' },
      // up to the restaurant: from the left platform at the upper train's foot, along the track's wall
      { id: 'stair-door', path: [p(2.3, -2.95, mid), p(2.3, -3.45, mid)], side: [-1.15, 1.15], clear: 2.4, look: 'hall' },
      { id: 'stair', path: [p(0.9, -4.8, mid), p(4.0, -4.8, mid), p(16.6, -4.8, dine), p(19.4, -4.8, dine)], side: [-1.45, 1.45], clear: 2.9, top: over, steps: true, look: 'dining' },
      { id: 'dining', ring: [G(-5.6, -14.6), G(26.6, -14.6), G(26.6, -6.25), G(-5.6, -6.25)], y: dine, top: over, look: 'dining', windows: { sill: 0.9, head: 2.75, every: 2.6, half: 0.95, sides: [0] } },
      { id: 'door-deck', path: [p(19.0, -14.5, dine), p(19.0, -15.2, dine), p(19.0, -17.0, DECK + 0.02)], side: [-0.75, 0.75], clear: 2.3, steps: true, look: 'dining', open: [1], gate: 'wood' }
    ],
    signs: [
      { cell: 'hoehenweg', at: [...G(24.12, 7.4), 662.9], n: dirTo(G(24, 9), G(17, 9)), w: 3.8, h: 0.48 },
      { cell: 'umsteigen', at: [...G(20.4, 9.35), 663.3], n: dirTo(G(20, 7), G(20, 14)), w: 3.2, h: 0.5, hang: true },
      { cell: 'davosab', at: [...G(20.4, 9.2), 663.3], n: dirTo(G(20, 14), G(20, 7)), w: 3.2, h: 0.5, hang: true },
      { cell: 'ausgang', at: [...G(24.12, 10.4), 663.35], n: dirTo(G(24, 9), G(17, 9)), w: 2.4, h: 0.38 },
      { cell: 'restaurant', at: [...G(2.3, -2.5), 660.9], n: dirTo(G(2, -2), G(2, 5)), w: 2.2, h: 0.36 }
    ],
    tables: { ring: [G(-4.6, -13.9), G(16.6, -13.9), G(16.6, -7.3), G(-4.6, -7.3)], y: dine, rows: 3, every: 2.7 },
    buffet: { a: G(25.2, -13.2), b: G(25.2, -7.1), y: dine },
    lamps: 3.4,
    people: [
      ...[[20.2, 7.0, 18, 3], [19.2, 7.6, 20.2, 7.1], [22.6, 12.6, 21.6, 12.9], [21.5, 13.1, 22.6, 12.7]].map(([a, r, b, q]) => ({ at: G(a, r), to: G(b, q), y })),
      { at: G(25.9, -10.3), to: G(20, -10.3), y: dine, staff: true }
    ]
  };
}
/** The direction from p to q */
function dirTo(p, q) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; }

// --- Weissfluhjoch ------------------------------------------------------------------------------------------------------
function weissfluhjoch() {
  const upper = trackOf(UPPER), L = cumOf(upper).at(-1), track = stretch(upper, L - 21.2, L), E = frameAt(upper.at(-1), upper.at(-2)), low = upper.at(-1)[2] + PLAT;
  const y = 1105.35, deep = 1104.2, hall = 1103.6, summit = 1103.9, cafe = 1104.38;
  return {
    id: 'weissfluhjoch', name: 'Weissfluhjoch', track, end: { line: UPPER, s: L - 21.2, dir: -1, left: -4.0, right: 5.2 },
    rooms: [
      ...trainHall(UPPER + '|top', track, { left: -4.0, right: 5.2, open: 0 }),
      { id: 'head', path: [[...E(-0.05, 0), low], [...E(3.9, 0), low]], side: [-4.0, 5.2], clear: 4.9, look: 'hall' },
      // up under the restaurant to the door's hall
      { id: 'stairs-up', path: [[-1930.6, -4090.5, low], [-1932.4, -4090.4, low], [-1946.0, -4089.2, y], [-1948.5, -4089.0, y]], side: [-1.75, 1.75], clear: 2.75, steps: true, look: 'hall' },
      { id: 'joch', ring: [[-1947.1, -4076.5], [-1952.9, -4076.3], [-1958.0, -4076.0], [-1957.1, -4085.7], [-1952.6, -4091.6], [-1948.45, -4091.9]], y, top: 1108.05, look: 'joch' },
      { id: 'door-joch', path: [[-1949.9, -4076.7, y], [-1949.9, -4075.5, y], [-1949.75, -4073.6, 1105.5]], side: [-1.45, 1.45], clear: 2.35, look: 'joch', open: [1], gate: 'red' },
      // the restaurant's ground floor, two steps and a landing down from it
      { id: 'cafe-door', path: [[-1947.9, -4081.05, y], [-1946.7, -4080.95, y], [-1945.5, -4080.85, cafe]], side: [-1.2, 1.2], clear: 2.35, steps: true, look: 'joch' },
      { id: 'cafe', ring: [[-1946.15, -4075.1], [-1922.95, -4077.2], [-1923.55, -4084.6], [-1946.8, -4084.4]], y: cafe, top: 1107.6, look: 'dining', windows: { sill: 0.55, head: 2.75, every: 2.45, half: 1.05, sides: [0] } },
      { id: 'door-terrace', path: [[-1930.35, -4076.9, cafe], [-1930.2, -4075.3, cafe - 0.05]], side: [-1.1, 1.1], clear: 2.35, look: 'dining', open: [1], gate: 'red' },
      // the way to the Gipfelbahn and the Schiferbahn
      { id: 'way-north', path: [[-1950.7, -4091.2, y], [-1953.4, -4095.0, 1105.2], [-1969.5, -4114.5, 1104.5], [-1979.6, -4127.2, deep]], side: [-1.5, 1.5], clear: 2.6, look: 'passage' },
      { id: 'way-across', path: [[-1990.9, -4128.7, summit], [-1982.5, -4128.5, deep], [-1965.3, -4128.9, deep]], side: [-1.5, 1.5], clear: 2.6, look: 'passage' },
      { id: 'way-schifer', path: [[-1966.8, -4130.2, deep], [-1966.8, -4134.0, 1104.0], [-1966.8, -4139.4, hall]], side: [-1.45, 1.45], clear: 2.6, look: 'passage' },
      { id: 'door-schifer', path: [[-1965.5, -4137.6, hall], [-1964.2, -4137.6, hall]], side: [-1.5, 1.5], clear: 2.6, look: 'passage', gate: 'red' },
      // the Schiferbahn's hall: in at the passage's level, up to the platform round the wheel, and the bay where the cabins sink away to the opening
      { id: 'schifer-low', ring: [[-1964.75, -4132.5], [-1953.95, -4134.0], [-1953.65, -4139.3], [-1964.55, -4139.3]], y: hall, top: 1111.5, look: 'works' },
      { id: 'schifer-stairs', path: [[-1963.25, -4139.2, hall], [-1963.25, -4142.9, 1105.6]], side: [-1.15, 1.15], clear: 5, top: 1111.5, steps: true, look: 'works' },
      { id: 'schifer', ring: [[-1962.05, -4139.25], [-1953.65, -4139.25], [-1953.2, -4149.6], [-1962.8, -4149.6], [-1962.85, -4148.35], [-1964.35, -4148.3], [-1964.45, -4142.8], [-1962.05, -4142.8]], y: 1105.6, top: 1111.5, look: 'works' },
      { id: 'schifer-bay', path: [[-1957.95, -4149.55, 1104.2], [-1957.45, -4162.0, 1100.0]], side: [-4.6, 4.6], clear: 6, top: 1111.5, look: 'works', pit: true, open: [] },
      { id: 'schifer-mouth', path: [[-1957.45, -4161.9, 1100.0], [-1957.4, -4163.2, 1099.6]], side: [-4.0, 4.0], clear: 8.2, look: 'works', pit: true, open: [1] },
      { id: 'gipfel', ring: [[-1998.55, -4142.9], [-1999.25, -4136.6], [-1999.7, -4129.0], [-1999.3, -4121.8], [-1993.0, -4121.5], [-1992.8, -4126.3], [-1990.4, -4126.1], [-1989.65, -4137.2], [-1992.0, -4138.0], [-1994.4, -4142.5]], y: summit, top: 1108.3, look: 'works' },
      { id: 'mouth-n', path: [[-1998.3, -4139.55, summit], [-2000.2, -4139.8, summit]], side: [-2.0, 2.0], clear: 4.2, look: 'works', open: [1], bar: 1 },
      { id: 'mouth-s', path: [[-1999.2, -4126.4, summit], [-2001.2, -4126.65, summit]], side: [-2.0, 2.0], clear: 4.2, look: 'works', open: [1], bar: 1 },
      // the stairs up to the yard, in the porch of the yellow house
      { id: 'porch-foot', path: [[-1966.0, -4138.3, hall], [-1968.4, -4138.3, hall], [-1972.0, -4138.3, 1104.0], [-1977.5, -4138.3, 1104.1]], side: [-1.25, 1.25], clear: 2.5, look: 'passage' },
      { id: 'porch-stairs', path: [[-1976.1, -4138.0, 1104.1], [-1976.1, -4136.6, 1104.1], [-1976.0, -4129.2, 1108.72], [-1975.9, -4126.6, 1108.72]], side: [-1.35, 1.35], clear: 2.35, steps: true, look: 'passage', open: [1], gate: 'red' }
    ],
    signs: [
      { cell: 'joch', at: [-1949.9, -4075.1, 1107.95], n: [0, 1], w: 3.3, h: 0.34, out: true },
      { cell: 'gipfel', at: [-1951.6, -4091.55, 1107.75], n: [0.1, 1], w: 3.4, h: 0.42 },
      { cell: 'schifer', at: [-1967.6, -4127.45, 1106.45], n: [0, -1], w: 2.2, h: 0.3 },
      { cell: 'schifer', at: [-1977.4, -4127.3, 1106.45], n: [-0.64, 0.77], w: 2.4, h: 0.32, hang: true },
      { cell: 'gipfel2', at: [-1983.9, -4128.5, 1106.45], n: [1, 0], w: 2.2, h: 0.3, hang: true },
      { cell: 'zurbahn3', at: [-1966.8, -4131.0, 1106.45], n: [0, -1], w: 2.4, h: 0.32, hang: true },
      { cell: 'zurbahn3', at: [-1984.1, -4128.5, 1106.45], n: [-1, 0], w: 2.4, h: 0.32, hang: true },
      { cell: 'ausgang', at: [-1949.9, -4076.55, 1107.9], n: [0, -1], w: 2.1, h: 0.3 },
      { cell: 'davosab', at: [-1948.35, -4088.95, 1107.85], n: [-1, 0.05], w: 2.6, h: 0.34 },
      { cell: 'ausgang', at: [-1976.05, -4137.05, 1106.45], n: [0, -1], w: 2.1, h: 0.3 },
      { cell: 'restaurant', at: [-1947.55, -4081.0, 1107.88], n: [-1, 0.05], w: 1.9, h: 0.28 },
      { cell: 'jochgross', at: [...E(3.84, 0.6), low + 2.7], n: dirTo(E(1, 0), E(0, 0)), w: 5.2, h: 0.62 },
      { cell: 'schiferhalle', at: [-1964.55, -4141.5, 1106.9], n: [1, 0.05], w: 4.6, h: 0.6 },
      { cell: 'karte', at: [-1957.35, -4081.5, 1106.85], n: [1, -0.1], w: 3.4, h: 1.55 }
    ],
    wheel: { at: [-1958, -4146.5], y: 1110.1, r: 2.8, top: 1111.5 },
    columns: [[-1951.2, -4080.3], [-1954.8, -4080.0], [-1951.5, -4085.4], [-1954.6, -4085.0]].map((p) => ({ at: p, y, top: 1108.05 })),
    tables: { ring: [[-1944.8, -4076.6], [-1932.5, -4077.7], [-1932.5, -4082.2], [-1943.6, -4082.2]], y: cafe, rows: 2, every: 2.5 },
    buffet: { a: [-1931.4, -4083.2], b: [-1924.5, -4083.3], y: cafe },
    lamps: 3.4,
    people: [
      ...[[-1955.9, -4078.6, -1954.9, -4078.2], [-1954.8, -4078.1, -1955.9, -4078.6], [-1949.9, -4086.6, -1950.4, -4091], [-1950.8, -4087.3, -1950.4, -4091]].map(([x, z, a, b]) => ({ at: [x, z], to: [a, b], y })),
      ...[[-1957.6, -4141.2, -1958, -4146], [-1956.6, -4140.9, -1958, -4146]].map(([x, z, a, b]) => ({ at: [x, z], to: [a, b], y: 1105.6 })),
      { at: [-1927.2, -4084.0], to: [-1927.2, -4079], y: cafe, staff: true }
    ]
  };
}

export const STATIONS = [davosDorf(), hoehenweg(), weissfluhjoch()];

/** Where one boards and is set down inside: a stop's `inside` { a, b: the platform's line [x, z, y], r, x, z, y, heading } (js/lift-rides.js) */
function platformLine(id, side, end) {
  const room = STATIONS.flatMap((s) => s.rooms).find((r) => r.id === id).path, off = (i) => { const p = room[i], A = room[Math.max(0, i - 1)], B = room[Math.min(room.length - 1, i + 1)], L = Math.hypot(B[0] - A[0], B[1] - A[1]); return [p[0] - ((B[1] - A[1]) / L) * side, p[1] + ((B[0] - A[0]) / L) * side, p[2] + PLAT]; };
  const a = off(0), b = off(room.length - 1), up = end === 'top', L = Math.hypot(b[0] - a[0], b[1] - a[1]), from = up ? b : a, to = up ? a : b, k = 1.6 / L; // (1.6 m before the platform's end, facing the way out)
  const p = from.map((v, i) => v + (to[i] - v) * k);
  return { a, b, x: p[0], z: p[1], y: p[2], heading: Math.atan2(from[0] - to[0], from[1] - to[1]) };
}
const spot = (x, z, y, heading, r) => ({ a: [x, z, y], b: [x, z, y], r, x, z, y, heading });
export const INSIDE = {
  [LOWER]: { valley: platformLine(`${LOWER}-right`, 2.6, 'valley'), top: platformLine(`${LOWER}|top-right`, 2.9, 'top') },
  [UPPER]: { valley: platformLine(`${UPPER}-right`, 2.6, 'valley'), top: platformLine(`${UPPER}|top-right`, 2.6, 'top') },
  schifer: spot(-1963.3, -4145.4, 1105.6, 0, 7),
  gipfel: spot(-1996.2, -4133, 1103.9, Math.PI / 2, 8)
};
