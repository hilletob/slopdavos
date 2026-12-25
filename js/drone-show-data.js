// js/drone-show-data.js
// The drone show over the Seehofseeli on the evening of 1 August (js/event-august.js puts it into the sky, js/drone-show.js
// draws it, js/missions-drones.js lets the player run it): the figures as strokes of light, which drone flies where, the
// flight from one figure to the next, the wind, the evening's programme. No three.js and no DOM in here
// (tests/missions-drones.test.mjs).
//
// That there was a show on 1.8.2025 at 22:30 is documented, its figures and the number of drones are not: these are made up,
// after the look of other shows (Davos 3.1.2024, Kronberg, Bern): lines of single points in even steps, black sky between.
//
// A figure's own space: metres, x to the right as the audience sees it, y up, z towards the audience, the middle at 0; about
// 64 m wide and 48 m high. A stroke: { p: [[x, y] …], c: colour, z, w: how densely it is set, a: the name of what moves it,
// closed }; `strokes` may be a function of the number of drones. Or `dots(n)`: single points [x, y, z, colour, cell], where
// `lamp(t, cell, n)` says how bright a cell shines and whether in the second colour. `move(t)` gives { name: { dx, dy, rot, x, y (the point it turns round), glow } } at t s after the figure stands.

import { N as GRID, TONES, dot, inK, onEdge } from './kraftwerk-signal.js';
import { NETNODE_BLUE } from './netnode-logo-data.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const WHITE = 0xf2f6ff, RED = 0xff1420, GOLD = 0xffb01c, AMBER = 0xff7a12, BLUE = 0x2f6cff, ICE = 0x86c4ff, GREEN = 0x2ee06a, PINK = 0xff4fa0, VIOLET = 0x9a5cff, SKIN = 0xffc79a;

// --- Drawing -------------------------------------------------------------------------------------------------------------------
/** A smooth line through points (Catmull-Rom) */
export function smooth(p, closed = false, steps = 6) {
  const n = p.length, out = [], at = (i) => (closed ? p[(i + n) % n] : p[clamp(i, 0, n - 1)]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)));
    }
  }
  if (!closed) out.push(p[n - 1]);
  return out;
}
const arc = (x, y, rx, a0 = 0, a1 = TAU, ry = rx, n = 28) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
const ring = (x, y, r, c, o = {}) => ({ p: arc(x, y, r, 0, TAU, o.ry ?? r).slice(0, -1), c, closed: true, ...o });
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const shift = (p, x, y, s = 1) => p.map(([a, b]) => [x + a * s, y + b * s]);
/** A star of five points */
const star = (x, y, r) => Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i * TAU / 10, q = i % 2 ? r * 0.42 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });

// Capitals of single strokes, 4 wide and 6 high
const LETTERS = {
  A: [[[0, 0], [2, 6], [4, 0]], [[0.75, 2.1], [3.25, 2.1]]], 'Ä': [[[0, 0], [2, 6], [4, 0]], [[0.75, 2.1], [3.25, 2.1]], [[0.8, 7.3]], [[3.2, 7.3]]],
  B: [[[0, 0], [0, 6], [2.4, 6], [3.5, 5.4], [3.5, 3.8], [2.4, 3.2], [0, 3.2]], [[2.4, 3.2], [3.9, 2.5], [3.9, 0.7], [2.6, 0], [0, 0]]],
  D: [[[0, 0], [0, 6], [2, 6], [3.5, 5], [4, 3], [3.5, 1], [2, 0], [0, 0]]], E: [[[3.7, 6], [0, 6], [0, 0], [3.7, 0]], [[0, 3.1], [3, 3.1]]],
  K: [[[0, 0], [0, 6]], [[3.8, 6], [0.2, 2.7]], [[1.5, 3.7], [4, 0]]], O: [[[2, 6], [0.5, 5.1], [0, 3], [0.5, 0.9], [2, 0], [3.5, 0.9], [4, 3], [3.5, 5.1], [2, 6]]],
  R: [[[0, 0], [0, 6], [2.5, 6], [3.8, 5.3], [3.8, 3.7], [2.5, 3], [0, 3]], [[1.9, 3], [4, 0]]],
  S: [[[3.8, 5.1], [2.6, 6], [1.2, 6], [0.1, 5.1], [0.3, 3.8], [3.6, 2.5], [3.9, 1.1], [2.8, 0], [1.1, 0], [0, 0.9]]], T: [[[0, 6], [4, 6]], [[2, 6], [2, 0]]],
  U: [[[0, 6], [0, 1.6], [0.9, 0.2], [2, 0], [3.1, 0.2], [4, 1.6], [4, 6]]], V: [[[0, 6], [2, 0], [4, 6]]],
  4: [[[3, 0], [3, 6], [0, 1.9], [4, 1.9]]], 0: [[[2, 6], [0.5, 5.1], [0, 3], [0.5, 0.9], [2, 0], [3.5, 0.9], [4, 3], [3.5, 5.1], [2, 6]]], '.': [[[0.2, 0.1]]], '–': [[[0.4, 3], [3.6, 3]]]
};
const WIDE = { '.': 0.6 };
/** A word, its middle at x, its foot at y, `h` m high */
function word(text, x, y, h, c, o = {}) {
  const k = h / 6, gap = 1.7, w = [...text].reduce((s, l) => s + (WIDE[l] ?? 4) + gap, -gap);
  let at = -w / 2;
  return [...text].flatMap((l) => { const s = LETTERS[l].map((p) => ({ p: shift(p, x + at * k, y, k), c, ...o })); at += (WIDE[l] ?? 4) + gap; return s; });
}

// --- The figures --------------------------------------------------------------------------------------------------------------
function kreuz() {
  const w = 4.3, l = 14, q = [[-w, l], [w, l], [w, w], [l, w], [l, -w], [w, -w], [w, -l], [-w, -l], [-w, -w], [-l, -w], [-l, w], [-w, w]];
  const S = 22, inner = q.map(([x, y]) => [x - Math.sign(x) * 2.1, y - Math.sign(y) * 2.1]);
  return { strokes: [{ p: q, c: WHITE, closed: true, z: 2.5, w: 1.1, a: 'cross' }, { p: inner, c: WHITE, closed: true, z: 2.5, w: 0.9, a: 'cross' }, { p: box(-S, -S, S, S), c: RED, closed: true, z: 0 }, { p: box(-S + 2.4, -S + 2.4, S - 2.4, S - 2.4), c: RED, closed: true, z: 0, w: 0.85 }, { p: box(-S, -S, S, S), c: 0xb0101c, closed: true, z: -4, w: 0.55 }],
    move: (t) => ({ cross: { glow: 1 + 0.25 * Math.sin(t * 2.6) } }) };
}
// An ibex on its rock, looking to the left
function steinbock() {
  const back = smooth([[-9.5, 7], [-6, 6.5], [0, 5.4], [7, 5.8], [12.5, 5.2], [15.5, 2.5], [16, -1.5], [15.2, -5.5]], false);
  const belly = smooth([[-8, -3.4], [-3, -4.6], [3, -4.8], [8.5, -3.6]], false);
  const chest = smooth([[-15, 6.5], [-13.8, 2.5], [-11.5, -1.5], [-10, -4]], false);
  const head = smooth([[-9.5, 7], [-11.2, 11.5], [-14, 14], [-17.5, 13], [-21.5, 9.6], [-22.6, 7.6], [-21, 6.4], [-17.5, 7.2], [-15, 6.5]], false);
  const horn = (dx, dy) => smooth([[-14.2 + dx, 14.2 + dy], [-13.4 + dx, 19.5 + dy], [-9 + dx, 23.8 + dy], [-2.5 + dx, 24.6 + dy], [3.6 + dx, 21.6 + dy], [6.6 + dx, 16.8 + dy]], false);
  const under = smooth([[-11.6, 13.2], [-10.6, 17.2], [-7.4, 20.4], [-2.6, 21.2], [2.4, 19.2], [6.6, 16.8]], false);
  const knobs = [[-15.4, 17.4], [-13.6, 21.6], [-10.2, 25], [-5.6, 26.7], [-0.6, 26.2], [3.6, 23.6]].map((p) => ({ p: [p], c: GOLD, z: 2, a: 'head' }));
  const far = (x0, y0, x1, x2, y2) => ({ p: [[x0, y0], [x1, (y0 + y2) / 2 - 0.5], [x2, y2]], c: 0xb8500a, z: -3, w: 0.85 });
  const leg = (x0, y0, x1, x2, y2, w, z) => [{ p: [[x0, y0], [x1, (y0 + y2) / 2 - 0.5], [x2, y2]], c: AMBER, z }, { p: [[x0 + w, y0], [x1 + w * 0.72, (y0 + y2) / 2 - 0.5], [x2 + w * 0.75, y2]], c: AMBER, z }];
  return { strokes: [
    { p: back, c: AMBER, z: 1 }, { p: belly, c: AMBER, z: 1 }, { p: chest, c: AMBER, z: 1 }, { p: head, c: AMBER, z: 2, a: 'head', w: 1.15 },
    { p: horn(0, 0), c: GOLD, z: 2, a: 'head', w: 1.2 }, { p: under, c: GOLD, z: 2, a: 'head', w: 1.1 }, ...knobs,
    { p: [[-16.6, 11]], c: WHITE, z: 3, a: 'head' }, { p: [[-19, 6], [-18.4, 3.4], [-17.3, 5.8]], c: GOLD, z: 2, a: 'head' },
    { p: [[-10.6, 11.8], [-7, 13.2], [-8.2, 10.4]], c: AMBER, z: 2, a: 'head' },
    ...leg(-11, -3.8, -11.6, -11.2, -14, 2.6, 2), far(-5, -4.8, -3.8, -4.8, -15), ...leg(8.6, -3.8, 10.6, 8.8, -14.4, 2.8, 2), far(15, -5, 17, 15.6, -13.6),
    { p: [[15.6, 3], [18.4, 4.4], [17, 1.6]], c: AMBER, z: 0 },
    { p: [[-30, -23], [-24, -19.5], [-19, -20], [-14, -14.6], [-3, -15.8], [2, -18], [7, -15], [18, -14], [22, -18], [28, -19], [32, -23.5]], c: ICE, z: 0, w: 0.9 }, { p: [[-14, -14.6], [-10, -19], [-12, -23]], c: BLUE, z: 0, w: 0.8 }, { p: [[7, -15], [11, -19], [9, -23]], c: BLUE, z: 0, w: 0.8 }
  ], move: (t) => ({ head: { rot: 0.1 * Math.sin(t * 1.1), x: -11, y: 7 } }) };
}
// The Tinzenhorn with its neighbours, as it stands at the end of the valley seen from Davos, and the sun coming up beside it
function berg() {
  const ridge = [[-32, -12], [-27, -7.5], [-24, -8.6], [-19, -1.5], [-16, 1], [-13.4, -1.6], [-9, 0.8], [-5.4, 7], [-2.6, 13.6], [0.6, 20.6], [2.4, 21.6], [3.6, 18.4], [5.6, 14.8], [7, 8], [10.4, 2.6], [13.4, 0.8], [17, 5.6], [19.6, 8.2], [22, 5], [25, -1.6], [28.4, -4.4], [32, -11]];
  return { strokes: [
    { p: ridge, c: ICE, z: 1, w: 1.25 },
    { p: [[1.8, 20], [0.2, 13.4], [2.6, 9.4], [-0.6, 4], [2, -1.4], [-1.4, -6]], c: WHITE, z: 3, w: 0.95 }, { p: [[0.2, 13.4], [-3.2, 6.6], [-6.8, 1], [-9.6, -5]], c: WHITE, z: 3, w: 0.85 }, { p: [[19, 7], [17.6, 1.6], [20, -3.6]], c: WHITE, z: 3, w: 0.85 }, { p: [[-16.4, 0], [-17.4, -4], [-15.6, -8]], c: WHITE, z: 3, w: 0.85 },
    { p: smooth([[-32, -17], [-22, -13], [-12, -14.6], [0, -18], [12, -15], [22, -12.6], [32, -16]]), c: GREEN, z: 6, w: 0.9 }, { p: smooth([[-32, -22.4], [-18, -19.4], [-4, -22.6], [10, -20], [32, -22]]), c: 0x1c9c50, z: 9, w: 0.8 },
    ring(-19, 13, 5.6, GOLD, { z: -6, a: 'sun', w: 1.1 }), ring(-19, 13, 3.1, 0xffd45a, { z: -6, a: 'sun', w: 0.9 }),
    ...Array.from({ length: 10 }, (_, i) => { const a = i * TAU / 10; return { p: [[-19 + Math.cos(a) * 8, 13 + Math.sin(a) * 8], [-19 + Math.cos(a) * 11, 13 + Math.sin(a) * 11]], c: AMBER, z: -6, a: 'rays' }; })
  ], move: (t) => { const dy = -9 * Math.exp(-t * 0.55); return { sun: { dy, glow: 1.1 }, rays: { dy, rot: t * 0.22, x: -19, y: 13, glow: 0.75 + 0.35 * Math.sin(t * 3) } }; } };
}
// Down the slope from the left, the skis on edge, the powder behind
function ski() {
  const k = -0.36, at = (x, y) => [x * Math.cos(k) - y * Math.sin(k), x * Math.sin(k) + y * Math.cos(k)];
  const s = (list, c, o = {}) => ({ p: list.map(([x, y]) => at(x, y)), c, z: 2, a: 'me', ...o });
  return { strokes: [
    s([[-13, -12.4], [9, -12.4], [12.6, -11.6], [14.4, -9.4]], ICE, { w: 1.2 }), s([[-15, -14.2], [8, -14.2], [11.6, -13.4], [13.4, -11.4]], BLUE, { z: -2 }),
    s([[-1.4, -12], [3.6, -6.4], [-3.6, -1.4]], AMBER, { w: 1.2 }), s([[1.4, -12], [6.4, -6.2], [-1, -0.2]], AMBER, { w: 1.1 }), s([[-3.6, -1.4], [-1, 5.2], [3, 9.6]], RED, { w: 1.2 }), s([[-1, -0.2], [2, 4.4], [5.4, 8]], RED, { w: 1.1 }), s([[3, 9.6], [5.4, 8]], RED),
    s([[3.8, 8.2], [8, 4.4], [12.2, 6.2]], RED, { z: 4 }), s([[12.2, 6.2], [9.4, 0], [2, -9.6]], WHITE, { z: 4, w: 0.7 }), s([[1.6, 8.4], [-3.4, 6.4], [-1.4, 2.4]], RED, { z: -1 }), s([[-1.4, 2.4], [-7, -3.4], [-15.4, -8]], WHITE, { z: -1, w: 0.7 }),
    { p: arc(...at(7.4, 12.4), 3.1).slice(0, -1), c: GOLD, closed: true, z: 2, a: 'me', w: 1.1 }, s([[8.4, 13.2], [10.6, 12]], WHITE, { z: 3 }),
    { p: [[-32, 5.4], [-20, 1], [-10, -3.4]].map(([x, y]) => [x, y - 10]), c: WHITE, z: 0, w: 0.75 }, { p: [[-18, -14.4], [32, -24]], c: WHITE, z: 0, w: 0.75 },
    ...Array.from({ length: 12 }, (_, i) => ({ p: [at(-17 - (i % 4) * 3.2, -12.4 + Math.floor(i / 4) * 3 + (i % 3) * 1.1)], c: i % 2 ? WHITE : ICE, z: (i % 5) - 2, a: `p${i % 4}` })),
    ...[[-26, 16], [-14, 21], [-22, 8], [20, 18], [27, 9], [-6, 15.5]].map((p, i) => ({ p: [p], c: ICE, z: -6 + i * 2, a: `f${i % 3}` }))
  ], move: (t) => {
    const w = Math.sin(t * 1.9), me = { dx: 3.4 * w, dy: -1.3 * w + 0.7 * Math.sin(t * 3.8), rot: 0.13 * Math.sin(t * 1.9 + 0.7), x: 0, y: -12 }, out = { me };
    for (let i = 0; i < 4; i++) { const q = (t * 0.9 + i / 4) % 1; out[`p${i}`] = { dx: 3.4 * w - 7 * q, dy: 4 * q * (1 - q) * 5 - 1.3 * w, glow: 1.2 * (1 - q) }; }
    for (let i = 0; i < 3; i++) out[`f${i}`] = { dx: Math.sin(t * 0.8 + i * 2) * 1.6, dy: -((t * 1.3 + i * 1.7) % 5) + 2.5 };
    return out;
  } };
}
function alphorn() {
  const top = smooth([[-13.4, 9.6], [-4, 3.4], [8, -4.8], [17, -11.4], [22.4, -14.6], [26.4, -13.4], [28.4, -9]], false), low = smooth([[-13.8, 8.7], [-4.8, 2.3], [7, -6.4], [16.4, -13.8], [22.6, -18.4], [29.4, -16.4], [32, -9.4]], false);
  const note = (x, y, c, a) => [ring(x, y, 1.35, c, { a, w: 0.8, z: 2 }), { p: [[x + 1.4, y], [x + 1.4, y + 6], [x + 4, y + 4.6]], c, a, z: 2, w: 0.85 }];
  return { strokes: [
    { p: top, c: GOLD, z: 3, w: 1.15 }, { p: low, c: GOLD, z: 3, w: 1.15 }, { p: arc(30.2, -9.2, 1.9, 0, TAU, 0.8, 10).slice(0, -1), c: AMBER, closed: true, z: 3 },
    { p: smooth([[-21, 13.6], [-22.2, 10.4], [-20.6, 7.4], [-17.4, 7], [-15.4, 8.8], [-14.6, 10.6], [-15.6, 13.4]]), c: SKIN, z: 0, w: 1.1, a: 'man' },
    { p: [[-24.8, 13.8], [-12.4, 13.8]], c: BLUE, z: 1, w: 1.1, a: 'man' }, { p: smooth([[-22.4, 14.4], [-21.6, 18.4], [-18.4, 19.2], [-15.4, 17.6], [-14.8, 14.4]]), c: BLUE, z: 1, a: 'man' }, { p: [[-20.6, 18.8], [-23.4, 23]], c: WHITE, z: 1, a: 'man' },
    { p: [[-21.6, 6.2], [-25, 2.6], [-24.8, -7.4], [-15.4, -7.4], [-14.4, 1], [-16.8, 6]], c: RED, z: 0, w: 1.15, a: 'man' }, { p: [[-19.4, 5.2], [-19.6, -7]], c: RED, z: 1, w: 0.8, a: 'man' },
    { p: [[-17, 4.6], [-11.6, 0.2], [-6.4, 4.2]], c: WHITE, z: 3, a: 'man' }, { p: [[-23, 3.4], [-18.4, -1.6], [-10.2, 6]], c: WHITE, z: 2, w: 0.9, a: 'man' },
    { p: [[-24, -8.4], [-24.4, -22]], c: BLUE, z: 0 }, { p: [[-20.4, -11], [-20.8, -22]], c: BLUE, z: 0 }, { p: [[-19.4, -11], [-17.6, -22]], c: BLUE, z: 0 }, { p: [[-15.6, -8.4], [-14, -22]], c: BLUE, z: 0 }, { p: [[-24.6, -22.6], [-19.6, -22.6]], c: AMBER, z: 1 }, { p: [[-17.8, -22.6], [-11.8, -22.6]], c: AMBER, z: 1 },
    ...note(13, 3, PINK, 'n0'), ...note(21, 9.5, VIOLET, 'n1'), ...note(27.5, 1.5, GREEN, 'n2')
  ], move: (t) => { const o = { man: { dy: 0.35 * Math.sin(t * 2), rot: 0.02 * Math.sin(t * 1.4), x: -20, y: -8 } }; for (let i = 0; i < 3; i++) o[`n${i}`] = { dx: 1.6 * Math.sin(t * 1.3 + i * 2), dy: 2.6 * Math.sin(t * 0.9 + i * 2.1), glow: 0.85 + 0.35 * Math.sin(t * 4 + i * 2) }; return o; } };
}
// The town's own humour: five stars, and what the parking costs
// The lettering of NETNODE: the middle lines of its letters (measured on js/netnode-logo-data.js; their outlines run together
// at this height), both N round arches; with many drones a second time in a deeper blue behind
function netnode() {
  const k = 0.462, X = (x) => (x - 72.6) * k, Y = (y) => (15.9 - y) * k, BLUE_NN = 0x1fa0ea, name = (i) => `n${i}`;
  const arch = (x) => [[x + 2.74, 24.3], [x + 2.74, 14], ...[1, 2, 3, 4, 5, 6, 7].map((i) => [x + 9.9 - 7.16 * Math.cos(i * Math.PI / 8), 14 - 6.8 * Math.sin(i * Math.PI / 8)]), [x + 17.06, 14], [x + 17.06, 24.3]];
  const e = (x) => [[[x + 13.2, 7.8], [x + 2.75, 7.8], [x + 2.75, 24.4], [x + 13.2, 24.4]], [[x + 5.6, 15.95], [x + 13, 15.95]]];
  const round = Array.from({ length: 24 }, (_, i) => [92.25 + 8.6 * Math.cos(i * TAU / 24), 16.1 + 8.6 * Math.sin(i * TAU / 24)]);
  const d = [[109.15, 7.8], [115.4, 7.8], [118.6, 8.5], [121.4, 10.2], [123.4, 12.9], [124.1, 16.05], [123.4, 19.3], [121.4, 22], [118.6, 23.7], [115.4, 24.35], [109.15, 24.35]];
  const lines = [[arch(0)], e(22.66), [[[42.6, 7.8], [54.9, 7.8]], [[48.74, 10.4], [48.74, 24.3]]], [arch(58.7)], [round], [d], e(129.62)];
  const word = (c, z, w) => lines.flatMap((l, i) => l.map((p) => ({ p: p.map(([x, y]) => [X(x), Y(y)]), c, z, w, a: name(i), closed: i === 4 || i === 5 })));
  // (a light runs through the word)
  return { strokes: (n) => (n < 260 ? word(BLUE_NN, 8, 1) : [...word(BLUE_NN, 8, 1), ...word(NETNODE_BLUE, 4.5, 0.62)]), move: (t) => Object.fromEntries(lines.map((_, i) => [name(i), { glow: 0.95 + 0.55 * Math.max(0, Math.cos(t * 2.1 - i * 0.62)) ** 4 }])) };
}
// The K of Kraftwerk AI on its grid of 16 × 16 lamps, moving as on the product's own page (js/kraftwerk-signal.js): the wave
// runs through it, the light runs round the edge, a green tick at the end. First the K's lamps, then the edge's, then the rest
const K_CELLS = (() => { const all = Array.from({ length: GRID * GRID }, (_, i) => [i % GRID, Math.floor(i / GRID), i]), k = all.filter(([x, y]) => inK(x, y)), edge = all.filter(([x, y]) => onEdge(x, y) >= 0).sort((a, b) => onEdge(a[0], a[1]) - onEdge(b[0], b[1])); return { k, edge, rest: all.filter((c) => !k.includes(c) && !edge.includes(c)) }; })();
const K_CYCLE = [['idle', 0.4], ['thinking', 3.4], ['working', 3.4], ['done', 2.6]];
function kraftwerk() {
  const step = 2.75, at = ([x, y, i], z) => [(x - 7.5) * step, (7.5 - y) * step, z, 0xffab2e, i];
  return {
    dots(n) {
      const { k, edge, rest } = K_CELLS, out = k.map((c) => at(c, 0));
      if (n >= k.length + edge.length) out.push(...edge.map((c) => at(c, 0)));
      if (n >= GRID * GRID) out.push(...rest.map((c) => at(c, 0)));
      for (let i = 0; out.length < n; i++) out.push(at(k[(i * 2 + (Math.floor(i * 2 / k.length) % 2)) % k.length], -2.2 * (1 + Math.floor(i / k.length)))); // (those left over behind the K: it has depth)
      return out;
    },
    // [brightness, green]; with too few drones for the tick the K itself turns green
    lamp(t, cell, n) {
      const x = cell % GRID, y = Math.floor(cell / GRID); let s = t % 9.8, state = 'idle';
      for (const [name, length] of K_CYCLE) { state = name; if (s < length) break; s -= length; }
      const ok = state === 'done' && s < 2.4;
      if (ok && n < GRID * GRID) return inK(x, y) ? [1, true] : [0, true];
      return [Math.max(dot(state, s, x, y), 0.06), ok];
    }
  };
}
function busse() {
  const strokes = [];
  for (let i = 0; i < 5; i++) strokes.push({ p: star(-25 + i * 12.5, 16, 6), c: GOLD, closed: true, z: 2, w: 0.95, a: `s${i}` });
  strokes.push(...word('BUSSE', 0, -5.6, 12, RED, { z: 1, w: 1.15 }), ...word('40.–', 0, -22.4, 12.4, WHITE, { z: 1, w: 1.15 }));
  return { strokes, move: (t) => Object.fromEntries([0, 1, 2, 3, 4].map((i) => [`s${i}`, { glow: Math.floor(t * 3 + i) % 2 ? 1.15 : 0.35 }])) };
}
function verkaest() {
  return { strokes: [
    { p: [[-19, 2.6], [17, 2.6], [19, 14], [-1, 22.4], [-19, 2.6]], c: GOLD, z: 2, w: 1.1 }, { p: [[-19, 2.6], [-17.4, 13], [-1, 22.4]], c: GOLD, z: -3, w: 0.8 }, { p: [[-19, 12.6], [19, 14]], c: 0xffd45a, z: 2, w: 0.001 },
    ring(-6, 9, 2.7, AMBER, { z: 3 }), ring(4.4, 7.6, 1.7, AMBER, { z: 3 }), ring(11.4, 11, 2.3, AMBER, { z: 3 }), ring(2.6, 15.4, 1.8, AMBER, { z: 3 }),
    ...word('VERKÄST', 0, -17, 10.4, RED, { z: 1, w: 1.25, a: 'text' })
  ].filter((s) => s.w !== 0.001), move: (t) => ({ text: { glow: 0.95 + 0.25 * Math.sin(t * 2.2) } }) };
}
function fondue() {
  const strokes = [
    { p: smooth([[-15, 2], [-15.4, -5], [-11.6, -11.6], [-4, -13.6], [4, -13.6], [11.6, -11.6], [15.4, -5], [15, 2]]), c: RED, z: 2, w: 1.15 }, { p: arc(0, 2.4, 15, 0, TAU, 3).slice(0, -1), c: GOLD, closed: true, z: 0, w: 1.1 }, { p: [[15.4, -1.6], [27, 1.8], [27.6, -0.8], [15.4, -5]], c: RED, z: 2 },
    { p: [[-1.4, -6.8], [1.4, -6.8]], c: WHITE, z: 4 }, { p: [[0, -4.4], [0, -9.2]], c: WHITE, z: 4 }, { p: [[-3, -6.8], [3, -6.8]], c: WHITE, z: 4 },
    { p: [[-13, -17.4], [13, -17.4]], c: ICE, z: 0 }, { p: [[-11, -17.4], [-14, -24]], c: ICE, z: 0 }, { p: [[11, -17.4], [14, -24]], c: ICE, z: 0 },
    ...[-5, 0, 5].map((x, i) => ({ p: smooth([[x - 1.3, -23], [x - 1.8, -20.8], [x, -18.6], [x + 1.8, -20.8], [x + 1.3, -23]]), c: i === 1 ? GOLD : AMBER, z: 1, a: `fl${i}` })),
    { p: [[4.6, 9], [18, 23]], c: WHITE, z: 4, a: 'fork' }, { p: box(1, 3.6, 6.2, 8.8), c: AMBER, closed: true, z: 4, a: 'fork', w: 1.1 },
    ...[-10, -4].map((x, i) => ({ p: smooth([[x, 7.4], [x + 1.8, 11], [x - 1.4, 14.6], [x + 1.4, 18.4], [x - 0.6, 21.6]]), c: ICE, z: -2, w: 0.75, a: `st${i}` }))
  ];
  return { strokes, move: (t) => { const d = Math.sin(t * 1.7); return { fork: { dy: 1.6 + 2.6 * d, dx: 1.4 * Math.cos(t * 1.7) }, st0: { dx: Math.sin(t * 1.5) * 1.2, glow: 0.75 }, st1: { dx: Math.sin(t * 1.5 + 2) * 1.2, glow: 0.75 }, fl0: { glow: 0.8 + 0.4 * Math.sin(t * 9) }, fl1: { glow: 0.9 + 0.35 * Math.sin(t * 11 + 1) }, fl2: { glow: 0.8 + 0.4 * Math.sin(t * 10 + 2) } }; } };
}
function edelweiss() {
  const strokes = [], petal = (a, r, w) => { const c = Math.cos(a), s = Math.sin(a), P = [[4, -w * 0.45], [r * 0.5, -w], [r * 0.84, -w * 0.62], [r, 0], [r * 0.84, w * 0.62], [r * 0.5, w], [4, w * 0.45]]; return smooth(P.map(([x, y]) => [x * c - y * s, 2 + x * s + y * c])); };
  for (let i = 0; i < 8; i++) strokes.push({ p: petal(Math.PI / 2 + i * TAU / 8, i % 2 ? 15.6 : 21.4, i % 2 ? 2.9 : 3.8), c: i % 2 ? ICE : WHITE, z: i % 2 ? -2 : 2, a: 'flower' });
  for (let i = 0; i < 7; i++) { const a = i * TAU / 6; strokes.push(ring(i === 6 ? 0 : Math.cos(a) * 3.1, 2 + (i === 6 ? 0 : Math.sin(a) * 3.1), 1.15, GOLD, { z: 4, w: 0.8, a: 'flower' })); }
  strokes.push({ p: smooth([[0.8, -18.6], [1.8, -21.4], [0.6, -25]]), c: GREEN, z: 0 });
  return { strokes, move: (t) => ({ flower: { rot: 0.16 * Math.sin(t * 0.8), x: 0, y: 2 } }) };
}
function davos() {
  return { strokes: [
    ...word('DAVOS', 0, -13, 15.6, WHITE, { z: 4, w: 1.2, a: 'front' }), ...word('DAVOS', 1.3, -14, 15.6, BLUE, { z: -3, w: 0.75 }),
    { p: [[-31, 5.4], [-24, 9], [-20, 7.4], [-13.4, 14], [-10, 11.4], [-5, 17], [-0.6, 23.4], [1.4, 23.6], [4.8, 17], [8.4, 11], [13, 15.6], [16, 13.4], [21, 8.6], [25, 10], [31, 5.4]], c: ICE, z: 0, w: 0.9, a: 'ridge' },
    { p: smooth([[-29, -19], [-15, -17.4], [0, -19.6], [15, -17.4], [29, -19]]), c: GOLD, z: 2, w: 0.9, a: 'ridge' }
  ], move: (t) => ({ front: { glow: 1 + 0.2 * Math.sin(t * 2.4) }, ridge: { glow: 0.85 + 0.2 * Math.sin(t * 1.7) } }) };
}
// The end: the cross in a wheel of light, a star at every canton
function finale() {
  const w = 3.1, l = 10, q = [[-w, l], [w, l], [w, w], [l, w], [l, -w], [w, -w], [w, -l], [-w, -l], [-w, -w], [-l, -w], [-l, w], [-w, w]];
  return { strokes: [
    { p: q, c: WHITE, closed: true, z: 4, w: 1.2, a: 'cross' }, ring(0, 0, 15.4, RED, { z: 1, w: 1.15 }), ring(0, 0, 17.4, RED, { z: -2, w: 0.9 }),
    ...Array.from({ length: 13 }, (_, i) => { const a = i * TAU / 13; return { p: [[Math.cos(a) * 19.8, Math.sin(a) * 19.8], [Math.cos(a + 0.12) * 23.6, Math.sin(a + 0.12) * 23.6], [Math.cos(a + 0.34) * 26, Math.sin(a + 0.34) * 26]], c: [GOLD, WHITE, AMBER][i % 3], z: 0, a: 'wheel', w: 1 }; })
  ], move: (t) => ({ cross: { glow: 1.1 + 0.3 * Math.sin(t * 6) }, wheel: { rot: t * 0.5, x: 0, y: 0, glow: 0.9 + 0.3 * Math.sin(t * 5) } }) };
}

/** The figures: name, the medal's worth of it for the mission (`value` 1–3), how much the wind takes hold of it (`sail`) */
export const FIGURES = {
  kreuz: { name: 'Swiss cross', de: 'Schweizerkreuz', value: 1, sail: 0.6, ...kreuz() },
  berg: { name: 'Tinzenhorn', de: 'Tinzenhorn', value: 2, sail: 1, ...berg() },
  steinbock: { name: 'Ibex', de: 'Steinbock', value: 3, sail: 1.3, ...steinbock() },
  ski: { name: 'Skier', de: 'Skifahrer', value: 2, sail: 1, ...ski() },
  alphorn: { name: 'Alphorn player', de: 'Alphornbläser', value: 3, sail: 1.3, ...alphorn() },
  busse: { name: 'Parking fine', de: 'Parkbusse', value: 2, sail: 0.8, ...busse() },
  verkaest: { name: 'Cheesed', de: 'Verkäst', value: 3, sail: 1.4, ...verkaest() },
  fondue: { name: 'Fondue', de: 'Fondue', value: 2, sail: 0.9, ...fondue() },
  edelweiss: { name: 'Edelweiss', de: 'Edelweiss', value: 1, sail: 0.7, ...edelweiss() },
  netnode: { name: 'NETNODE', de: 'NETNODE', value: 2, sail: 1.3, ...netnode() },
  kraftwerk: { name: 'Kraftwerk AI', de: 'Kraftwerk AI', value: 3, sail: 1.05, ...kraftwerk() },
  davos: { name: 'DAVOS', de: 'DAVOS', value: 3, sail: 1.4, ...davos() },
  finale: { name: 'Finale', de: 'Finale', value: 3, sail: 1, ...finale() }
};

// --- The drones on the strokes ---------------------------------------------------------------------------------------------------
const lengthOf = (s) => { let L = 0; const p = s.p, n = p.length; for (let i = 1; i < n + (s.closed ? 1 : 0); i++) L += Math.hypot(p[i % n][0] - p[i - 1][0], p[i % n][1] - p[i - 1][1]); return L; };
function along(s, d) {
  const p = s.p, n = p.length;
  for (let i = 1; i < n + (s.closed ? 1 : 0); i++) {
    const a = p[i - 1], b = p[i % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= L || i === n - (s.closed ? 0 : 1)) { const k = L ? clamp(d / L, 0, 1) : 0; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
    d -= L;
  }
  return p[0];
}
const linear = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const cache = new Map();
/** A figure for `n` drones: { n, pos (x, y, z …), col (linear rgb …), who (index of what moves it, 0 nothing), names } */
export function figurePoints(id, n) {
  const key = `${id}|${n}`;
  if (cache.has(key)) return cache.get(key);
  const f = FIGURES[id];
  if (f.dots) {
    const P = f.dots(n), F = { id, n, pos: new Float32Array(n * 3), col: new Float32Array(n * 3), who: new Uint8Array(n), names: [''], cell: new Int16Array(n) };
    P.forEach(([x, y, z, c, cell], i) => { F.pos.set([x, y, z], i * 3); F.col.set([linear(c >> 16), linear((c >> 8) & 255), linear(c & 255)], i * 3); F.cell[i] = cell; });
    cache.set(key, F);
    return F;
  }
  const strokes = typeof f.strokes === 'function' ? f.strokes(n) : f.strokes, L = strokes.map((s) => lengthOf(s) * (s.w ?? 1)), dots = strokes.filter((s) => s.p.length === 1).length;
  // every stroke its share of the drones, at least its ends; what is left over goes to where the steps are widest
  const least = strokes.map((s) => (s.p.length === 1 ? 1 : 2)), all = L.reduce((a, b) => a + b, 0), room = n - dots, count = strokes.map((s, i) => (s.p.length === 1 ? 1 : Math.max(least[i], Math.floor(L[i] / all * room))));
  let sum = count.reduce((a, b) => a + b, 0);
  const step = (i) => (strokes[i].p.length === 1 ? 0 : L[i] / count[i]);
  while (sum < n) { let b = 0; for (let i = 1; i < count.length; i++) if (step(i) > step(b)) b = i; count[b]++; sum++; }
  while (sum > n) { let b = -1; for (let i = 0; i < count.length; i++) if (count[i] > least[i] && (b < 0 || step(i) < step(b))) b = i; if (b < 0) break; count[b]--; sum--; }
  const names = [''], pos = new Float32Array(n * 3), col = new Float32Array(n * 3), who = new Uint8Array(n);
  let k = 0;
  strokes.forEach((s, i) => {
    const m = count[i], len = lengthOf(s);
    if (s.a && !names.includes(s.a)) names.push(s.a);
    for (let j = 0; j < m && k < n; j++, k++) {
      const [x, y] = m === 1 ? s.p[0] : along(s, len * j / (s.closed ? m : m - 1));
      pos.set([x, y, s.z || 0], k * 3); col.set([linear(s.c >> 16), linear((s.c >> 8) & 255), linear(s.c & 255)], k * 3); who[k] = s.a ? names.indexOf(s.a) : 0;
    }
  });
  // (where two strokes meet, one drone hangs in front of the other)
  for (let i = 1; i < n; i++) for (let j = 0; j < i; j++) if (Math.hypot(pos[i * 3] - pos[j * 3], pos[i * 3 + 1] - pos[j * 3 + 1], pos[i * 3 + 2] - pos[j * 3 + 2]) < 0.7) { pos[i * 3 + 2] += 1.1; j = -1; }
  const out = { id, n, pos, col, who, names };
  cache.set(key, out);
  return out;
}

/**
 * Which drone goes to which point: the assignment with the smallest sum of squared ways (so that no two straight ways flown at
 * the same pace meet). from, to: x, y, z … of n points. Returns for each drone the index of its point. Shortest augmenting
 * paths (Jonker and Volgenant), n³ at worst: a few hundredths of a second for 300.
 */
export function assign(from, to, n) {
  const u = new Float64Array(n + 1), v = new Float64Array(n + 1), p = new Int32Array(n + 1), way = new Int32Array(n + 1), min = new Float64Array(n + 1), used = new Uint8Array(n + 1);
  for (let i = 1; i <= n; i++) {
    p[0] = i; min.fill(Infinity); used.fill(0);
    let j0 = 0;
    do {
      used[j0] = 1;
      const i0 = p[j0], a = (i0 - 1) * 3, x = from[a], y = from[a + 1], z = from[a + 2];
      let delta = Infinity, j1 = 0;
      for (let j = 1; j <= n; j++) {
        if (used[j]) continue;
        const b = (j - 1) * 3, c = (x - to[b]) ** 2 + (y - to[b + 1]) ** 2 + (z - to[b + 2]) ** 2 - u[i0] - v[j];
        if (c < min[j]) { min[j] = c; way[j] = j0; }
        if (min[j] < delta) { delta = min[j]; j1 = j; }
      }
      for (let j = 0; j <= n; j++) if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else min[j] -= delta;
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const out = new Uint16Array(n);
  for (let j = 1; j <= n; j++) out[p[j] - 1] = j - 1;
  return out;
}

// --- The fleet -------------------------------------------------------------------------------------------------------------------
export const PACKS = 6; // the drones fly in six groups that are charged and exchanged together
const noise = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
const OK = TONES.ok.map(linear);
const eased = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * k * (k * (6 * k - 15) + 10));
/**
 * The drones: where each one is and how it shines, in the figure's space (pos x, y, z; lit r, g, b and how bright). `field`:
 * the places on the launch field in that space, x, y, z … (n of them).
 */
export class Fleet {
  constructor(n, field) {
    Object.assign(this, { n, field, pos: new Float32Array(n * 3), lit: new Float32Array(n * 4), from: new Float32Array(n * 3), was: new Float32Array(n * 3), to: new Uint16Array(n), id: null, flight: 0, took: 1, quality: 1, t: 0, stood: 0, wind: [0, 0], packs: new Float32Array(PACKS).fill(1), gone: new Float32Array(PACKS) });
    this.land(true);
  }
  /** On the field, dark (`now`), or on the way back to it */
  land(now = false, seconds = 6) {
    if (now) { this.pos.set(this.field); this.lit.fill(0); for (let i = 0; i < this.n; i++) this.to[i] = i; this.from.set(this.field); this.was.fill(0); this.id = null; this.flight = this.took = 1; return; }
    this._leave(this.field, null, seconds, 1);
  }
  /** Off to the figure `id` in `seconds`; `quality` 0–1: how cleanly it comes together */
  go(id, seconds = 4, quality = 1) { this._leave(figurePoints(id, this.n).pos, id, seconds, quality); }
  /** There at once (the show joined in the middle) */
  place(id) { const F = figurePoints(id, this.n); this.id = id; for (let i = 0; i < this.n; i++) this.to[i] = i; this.from.set(F.pos); this.was.set(F.col); this.pos.set(F.pos); this.flight = this.took = 1; this.stood = 0; this.quality = 1; }
  _leave(points, id, seconds, quality) {
    this.from.set(this.pos);
    for (let i = 0; i < this.n; i++) for (let k = 0; k < 3; k++) this.was[i * 3 + k] = this.lit[i * 4 + k];
    this.to = assign(this.from, points, this.n);
    this.id = id; this.flight = 0; this.took = Math.max(0.2, seconds); this.quality = clamp(quality, 0, 1); this.stood = 0;
  }
  get standing() { return this.flight >= this.took; }
  /** `wind` [x, y]: how far it pushes the figure out of shape (0 none, 1 beyond recognition); `calm` 0–1: the drones' own trembling */
  step(dt, { wind = this.wind, tremble = 1, flash = 0 } = {}) {
    this.t += dt; this.flight += dt; this.wind = wind;
    const { n, pos, lit, from, was, to, t } = this, F = this.id ? figurePoints(this.id, n) : null, target = F ? F.pos : this.field;
    const k0 = this.flight / this.took, stand = Math.max(0, this.flight - this.took); this.stood = stand;
    // (a figure that came together badly settles slowly)
    const loose = (1 - this.quality) * 6.5 * Math.exp(-stand / 7), move = F ? FIGURES[this.id].move?.(stand + 0.0001) || {} : {}, M = F ? F.names.map((q) => move[q] || null) : [null];
    const [wx, wy] = wind, blow = Math.hypot(wx, wy), lamp = F?.cell && FIGURES[this.id].lamp;
    for (let i = 0; i < n; i++) {
      const a = i * 3, b = to[i] * 3, h = noise(i, 1), g = noise(i, 2), m = F ? M[F.who[to[i]]] : null;
      let x = target[b], y = target[b + 1], z = target[b + 2], shine = 1, second = false;
      if (lamp) [shine, second] = lamp(stand, F.cell[to[i]], n);
      if (m) {
        if (m.rot) { const c = Math.cos(m.rot), s = Math.sin(m.rot), dx = x - m.x, dy = y - m.y; x = m.x + dx * c - dy * s; y = m.y + dx * s + dy * c; }
        x += m.dx || 0; y += m.dy || 0; shine = m.glow ?? 1;
      }
      if (F && loose > 0.02) { x += h * loose; y += g * loose; z += noise(i, 3) * loose; }
      // the ways: a little after one another, bowed to and fro so that nobody meets in the middle
      const k = eased(clamp((k0 - 0.1 * (h + 1)) / 0.8, 0, 1)), bow = Math.sin(k * Math.PI) * noise(i, 4) * 3;
      x = from[a] + (x - from[a]) * k; y = from[a + 1] + (y - from[a + 1]) * k; z = from[a + 2] + (z - from[a + 2]) * k + bow;
      if (F && (blow > 0.004 || tremble)) {
        // the wind: the whole figure leans and streams away, its edges first, every drone fighting for its place
        const up = (y + 24) / 48, w = 0.45 + 0.55 * up + 0.3 * h, flutter = Math.sin(t * 5.2 + x * 0.22 + i) * 0.6 * blow + Math.sin(t * 1.9 + i * 1.7) * 0.11 * tremble;
        x += k * (wx * 13 * w + wx * Math.sin(y * 0.3 + t * 2.4) * 3.6 + flutter); y += k * (wy * 10 * w + wx * Math.sin(x * 0.16 + t * 2.1) * 4.2 + Math.sin(t * 2.3 + i * 2.3) * 0.1 * tremble); z += k * blow * g * 4;
      }
      pos[a] = x; pos[a + 1] = y; pos[a + 2] = z;
      // the light: dimmer on the way, fading from one colour into the other
      const c = clamp((k0 - 0.35) / 0.5, 0, 1), dim = k0 < 1 ? 1 - 0.55 * Math.sin(Math.PI * clamp(k0, 0, 1)) : 1, q = i * 4, pack = i % PACKS, charge = this.packs[pack];
      let r = F ? was[a] + (F.col[b] - was[a]) * c : was[a] * (1 - c), gg = F ? was[a + 1] + (F.col[b + 1] - was[a + 1]) * c : was[a + 1] * (1 - c), bb = F ? was[a + 2] + (F.col[b + 2] - was[a + 2]) * c : was[a + 2] * (1 - c), l = dim * shine * (0.94 + 0.06 * Math.sin(t * 7 + i));
      if (second) { r = OK[0]; gg = OK[1]; bb = OK[2]; }
      if (F && charge < 0.25 && charge > 0) { const on = Math.sin(t * 9) > 0; r = 1; gg = bb = 0.01; l = on ? 1.25 : 0.12; }
      if (flash > 0) { r += (1 - r) * flash * 0.7; gg += (1 - gg) * flash * 0.7; bb += (1 - bb) * flash * 0.7; l *= 1 + flash; }
      lit[q] = r; lit[q + 1] = gg; lit[q + 2] = bb; lit[q + 3] = charge <= 0 ? 0 : l;
    }
  }
}

/** Places on the launch field: rows of drones, `step` m apart, in the show's own space (`dy` m under its middle, `dz` behind it) */
export function fieldPlaces(n, { across = 25, step = 2, dy = -70, dz = 0, dx = 0 } = {}) {
  const out = new Float32Array(n * 3), rows = Math.ceil(n / across);
  for (let i = 0; i < n; i++) out.set([dx + (i % across - (across - 1) / 2) * step, dy, dz + (Math.floor(i / across) - (rows - 1) / 2) * step], i * 3);
  return out;
}

/** The show's desk on the north-west bank and which way it looks (to the figures over the meadow beyond the pond) */
export const DESK = { x: 710.5, z: -1446.4, yaw: 1.031 };

// --- The evening's programme -------------------------------------------------------------------------------------------------------
/** By the game's clock (a minute of it is a second): off the field at 22:15, down again just before midnight */
export const PROGRAMME = { from: 22 * 60 + 15, to: 23 * 60 + 57, flight: 3.8, start: 6.5, landing: 6, figures: ['kreuz', 'steinbock', 'berg', 'ski', 'netnode', 'alphorn', 'busse', 'kraftwerk', 'verkaest', 'davos'], longer: { kraftwerk: 1.6 } }; // (longer: the K shows all it can do)
/** What is on at the minute `m` (with fractions): null, { id, i, since, left } of the figure flown to or standing, { landing: true, since } */
export function onProgramme(m, P = PROGRAMME) {
  if (m < P.from || m >= P.to) return null;
  const s = m - P.from, end = P.to - P.from - P.landing, weight = P.figures.map((id) => P.longer?.[id] ?? 1), each = (end - P.start) / weight.reduce((a, b) => a + b, 0);
  if (s >= end) return { landing: true, since: s - end, i: P.figures.length };
  // (the first one has the climb from the field on top)
  let i = 0, from = 0, to = P.start + each * weight[0];
  while (s >= to && i < weight.length - 1) { i++; from = to; to += each * weight[i]; }
  return { id: P.figures[i], i, since: s - from, left: to - s };
}
