import { wallFrame } from './spital-data.js';

// js/oberhoefji-photo.js
// Oberhöfji and the cowshed before it as six photographs of the user's show them from the Loipe (26 December 2026): what
// stands on the walls one sees from there, piece by piece, over the engine's houses (js/house-group.js, `hand` with `extra`).
// A wall named here is left without the engine's windows (`bare`); the walls no photograph shows keep the engine's bays, a
// guess. A wall's `s` runs from left to right seen from outside, heights in the world frame, both read off the photographs
// with the camera's place and the surveyed walls' corners. The lowest three metres stand behind the bank of snow in them:
// the row of windows there is a guess too.

const DARK = [0.055, 0.032, 0.022], LOG = [0.31, 0.165, 0.075], POST = [0.42, 0.26, 0.13], LARCH = [0.25, 0.135, 0.065], OLD = [0.085, 0.056, 0.04];
const BLACK = [0.03, 0.03, 0.034], WHITE = [0.6, 0.6, 0.575], FRAME = [0.5, 0.5, 0.48], RED = [0.082, 0.032, 0.02], RUST = [0.13, 0.054, 0.028], STEEL = [0.36, 0.38, 0.39];
const SHUTTER = [0.075, 0.04, 0.025], BLUE = [0.03, 0.07, 0.3], WOOD = [0.34, 0.235, 0.13], END = [0.3, 0.2, 0.105], CLOTH = [0.42, 0.43, 0.43], TARP = [0.3, 0.31, 0.31];

const win = (s0, s1, y0, y1, o = {}) => ({ k: 'win', s: [s0, s1], y: [y0, y1, o.yr ?? y1], n: 2, frame: DARK, ...o });
const shut = (s0, s1, y0, y1, c = SHUTTER) => ({ k: 'shut', s: [s0, s1], y: [y0, y1], c });
const board = (s0, s1, y0, yl, yr = yl, c = DARK) => ({ k: 'board', s: [s0, s1], y: [y0, yl, yr], c });
const block = (s0, s1, o0, o1, y0, y1, c) => ({ k: 'block', s: [s0, s1], o: [o0, o1], y: [y0, y1], c });
const rail = (s0, s1, floor, depth, style, c, o = {}) => ({ k: 'rail', s: [s0, s1], y: [floor], depth, style, c, h: 1, ...o });

const row = (list, y0, y1, o) => list.map(([a, b]) => win(a, b, y0, y1, o));

export const PHOTOS = {
  // white from the ground to the eaves, the dark red boards in the gable only; deep windows with a brown shutter folded in
  w127047386: {
    timber: { from: 23.85, colour: RED }, shutters: 0, balconies: [],
    doors: [{ on: [[1758.52, -1690.5], [1767.83, -1689.45]], s: 5.7, w: 1.1, colour: [0.1, 0.055, 0.03] }],
    fronts: [
      { on: [[1759.48, -1699.03], [1758.52, -1690.5]], items: [
        ...row([[1.85, 3], [4.6, 5.6], [6.5, 7.5]], 22.45, 23.65, { leaf: true, sill: true, cloth: 0.75 }), ...row([[1.95, 3.05], [4.65, 5.65], [6.55, 7.6]], 20.05, 21.3, { leaf: true, sill: true, cloth: 0.75 })
      ] },
      { on: [[1758.52, -1690.5], [1767.83, -1689.45]], items: [
        ...row([[4.7, 5.6], [6.9, 7.9]], 22.45, 23.65, { leaf: true, sill: true, cloth: 0.75 }), ...row([[1.5, 2.4], [3.3, 4.2], [7.2, 8.1]], 20.6, 21.85, { leaf: true, sill: true, cloth: 0.75 })
      ] }
    ]
  },
  // the stable against it, dark planks under the same roof
  w1526297386: { timber: null, allLogs: OLD, fronts: [] },
  // white, a tall gable: closed brown shutters on the right, the loggias in dark boards on the left, glass up to the roof
  w127047401: {
    timber: null, shutters: 3,
    fronts: [{ on: [[1802.6, -1700.55], [1802.31, -1685.89]], items: [
      board(0.55, 3, 28.9, 30.45, 30.45), board(0.55, 3, 28.15, 28.75), win(1.95, 3, 30.55, 30.75, { yr: 31.25, n: 1 }),
      win(5.05, 7.5, 31.6, 31.75, { yr: 32.95, n: 1 }), win(5.05, 7.5, 29.7, 31.45, { n: 3 }), block(7.55, 8, 0, 0.9, 29.6, 31.8, DARK),
      win(5.1, 6.1, 27.2, 28.9, { n: 1 }), rail(3.4, 7.5, 29.05, 1.2, 'slats', DARK),
      board(8.75, 11.3, 31.8, 33.1, 32.35), win(8.8, 11.3, 29.75, 31.6, { n: 3, cloth: 1 }), block(4, 11.4, 0.02, 0.16, 31.62, 31.74, [0.33, 0.33, 0.32]),
      block(7.55, 8.6, 0, 0.5, 29.3, 30.5, WHITE), block(12.45, 14.6, 0, 0.5, 29.3, 30.5, WHITE), block(7.55, 14.6, 0, 0.5, 29.1, 29.45, WHITE), rail(8.6, 12.45, 29.45, 0.5, 'slats', DARK),
      win(12.3, 13.9, 31.05, 31.6, { yr: 31.3 }),
      shut(8.7, 9.9, 27.6, 28.9), shut(11.7, 13.5, 27.7, 29), shut(8.15, 8.7, 24.9, 26.15), win(8.7, 9.45, 24.9, 26.15, { n: 1, cloth: 1 }), shut(9.45, 10.05, 24.9, 26.15), shut(11.2, 13.5, 25, 26.3),
      ...row([[1, 2.4], [4.2, 5.6]], 24.9, 26.2), ...row([[1.4, 2.6], [4.4, 5.6], [8.7, 9.9], [11.8, 13]], 22.3, 23.5)
    ] }]
  },
  // the chalet of round logs from the ground: a glazed gable round a trunk, a dormer with a small balcony on each side
  w127047412: {
    timber: null, modern: true, allLogs: LOG, balconies: [], chimneys: [],
    fronts: [
      { on: [[1756.25, -1676.91], [1755.9, -1672.84]], items: [{ k: 'dormer', s: [0.85, 2.6] }, win(1.4, 3.4, 21.5, 23.3, { frame: POST, cloth: 1 }), { k: 'ends', s: 0.1, y: [20, 24] }] },
      { on: [[1753.96, -1673.01], [1751.96, -1668.89]], items: [
        win(1.75, 4.2, 24.3, 26.05, { yr: 26.95, bar: 25.25, frame: POST, n: 1 }), win(1.75, 4.2, 21.4, 23.55, { frame: POST, n: 3 }),
        block(-0.12, 0.2, -0.05, 0.2, 20, 25.5, POST), block(4.3, 4.63, -0.1, 0.16, 24.1, 27.55, POST), block(0, 4.6, 0, 0.1, 24.02, 24.2, END)
      ] },
      { on: [[1751.96, -1668.89], [1753.22, -1664.14]], items: [
        win(0.6, 3, 24.3, 27, { yr: 26.15, bar: 25.25, frame: POST, n: 1 }), win(0.6, 3, 21.4, 23.55, { frame: POST, n: 3 }),
        block(0, 0.33, -0.1, 0.16, 24.1, 27.55, POST), block(4.2, 4.5, -0.05, 0.2, 24.1, 25.6, POST), block(0, 4.9, 0, 0.1, 24.02, 24.2, END), { k: 'ends', s: 4.75, y: [20, 24] }
      ] },
      { on: [[1755.15, -1663.97], [1754.8, -1659.83]], items: [{ k: 'dormer', s: [1.75, 3.5] }, win(0.95, 2.85, 21.5, 23.3, { frame: POST, cloth: 1 }), { k: 'ends', s: 4, y: [20, 24] }, block(3.6, 3.85, 0.75, 1, 22.9, 25.2, POST)] },
      { on: [[1754.8, -1659.83], [1763.9, -1659.06]], keep: true, items: [rail(0.2, 8.6, 24.05, 1.4, 'bars', BLACK)] },
      { on: [[1764.25, -1663.2], [1768.43, -1662.85]], keep: true, items: [] }
    ],
    pipe: [1758.3, -1671.3, 28.7]
  },
  // the garage in front of number 3: dark boards under the same low roof
  w1526297388: { timber: null, allLogs: LARCH, fronts: [{ on: [[1763.02, -1652.85], [1771.36, -1650.84]], items: [win(3.6, 5, 21.2, 22.3, { frame: POST })] }] },
  // white pillars and black boards by turns, two balconies of dark planks, closed shutters behind them
  w127047355: {
    timber: null, colour: WHITE, shutters: 3, balconies: [], chimneys: [[1792.4, -1654.6, 33.6], [1797.6, -1651.2, 31.6], [1791.6, -1661.6, 33.1]],
    fronts: [{ on: [[1786.1, -1666.36], [1785.12, -1650.8]], items: [
      board(8, 11.2, 30.75, 32.15, 30.95), win(8, 11.15, 29.4, 30.7, { n: 4 }), board(11.2, 14.75, 28.65, 30.85, 29.4), board(8.45, 10.95, 26.05, 28.45), board(12.3, 14.8, 26.05, 28.3),
      shut(8.5, 10.9, 26.1, 28.4, [0.03, 0.022, 0.018]), shut(12.35, 14.75, 26.1, 28.25, [0.03, 0.022, 0.018]), block(11.9, 15.35, 0.02, 0.2, 28.35, 28.48, STEEL),
      win(4.2, 7.3, 29.4, 30.4, { yr: 31.85, n: 3 }), board(0.7, 4.1, 28.65, 29.35, 30.35), board(0.8, 3.2, 26.05, 28.3), board(4.4, 7, 26.05, 28.45), win(4.5, 6.9, 26.1, 28.35, { n: 3 }), win(0.9, 3.1, 26.1, 28.2, { n: 2 }),
      rail(3.6, 11.7, 28.55, 1.2, 'slats', DARK), rail(0.3, 15.5, 26, 1.2, 'slats', DARK), ...row([[1.2, 2.6], [5, 6.4], [9, 10.4], [12.8, 14.2]], 23.3, 24.6)
    ] }]
  },
  // larch from top to bottom over a white foot, two balconies of weathered boards, wooden shutters beside the white windows
  w127047371: {
    timber: null, allLogs: LARCH, balconies: [], chimneys: [[1817.6, -1639.2, 36.2]],
    fronts: [{ on: [[1814.24, -1647.71], [1811.78, -1637.08]], items: [
      win(4.65, 5.85, 31.2, 33.3, { frame: FRAME, cloth: 0.7 }), shut(5.9, 6.5, 31.3, 33.3, LARCH), win(2.7, 3.6, 31.75, 32.5, { frame: FRAME, n: 1 }), rail(3.3, 7.4, 31.15, 1.1, 'boards', OLD),
      shut(0.85, 2.25, 28.7, 30.7, LARCH), win(4.4, 6.6, 28.7, 30.7, { frame: FRAME, n: 3, cloth: 0.6 }), shut(3.65, 4.35, 28.75, 30.7, LARCH), shut(6.65, 7.4, 28.75, 30.7, LARCH), win(8.55, 9.95, 28.7, 30.7, { frame: FRAME, cloth: 0.8 }), shut(10, 10.6, 28.75, 30.7, LARCH),
      rail(0.1, 10.7, 28.55, 1.2, 'boards', OLD), win(4.4, 6.55, 26.1, 28.1, { frame: FRAME, n: 3 }), win(8.55, 9.95, 26.1, 28.1, { frame: FRAME }), block(0, 10.85, 0.02, 0.1, 25.6, 26, WHITE)
    ] }],
    // (the flat dormers on both sides of the ridge)
    boxes: [{ on: [[1811.78, -1637.08], [1821.58, -1634.81]], s: [2.2, 7.4], o: [-4.4, -0.9], y: [32, 34.15] }, { on: [[1824.04, -1645.44], [1814.24, -1647.71]], s: [2.6, 7.8], o: [-4.4, -0.9], y: [32, 34.15] }]
  },
  // the cowshed: red-brown boards from the ground, white doors and blue curtains to the yard, firewood along its gable
  w127047349: {
    timber: null, allLogs: RED, winUpTo: undefined, shed: true, doors: null,
    fronts: [
      { on: [[1676.14, -1723.74], [1672.82, -1693.86]], items: [
        { k: 'planks', s: [0, 30.05], y: [13.2, 17.7], c: RUST },
        win(27.3, 29.4, 14.1, 16.05, { frame: WHITE, n: 1 }), ...row([[22.6, 24], [24.7, 26]], 14.75, 15.85, { frame: STEEL, n: 1 }), ...row([[1.8, 3.2], [4.2, 5.6], [7, 8.4]], 14.75, 15.85, { frame: STEEL, n: 1 }),
        block(17.9, 20.2, 0.02, 0.07, 13.75, 15.95, BLUE), block(15.9, 17.4, 0.02, 0.07, 13.75, 15.95, BLUE), win(10.9, 15, 14, 16.1, { frame: WHITE, n: 2 }), block(10.7, 20.3, 0.05, 0.22, 16.15, 16.3, END)
        , ...[3.4, 9.7, 15.45, 21].flatMap((s) => [block(s, s + 0.32, 0, 0.18, 13.5, 17.1, [0.09, 0.05, 0.035]), block(s - 0.06, s + 0.38, 0, 0.65, 16.85, 17.35, [0.09, 0.05, 0.035])])
      ] },
      { on: [[1672.82, -1693.86], [1697.92, -1691.07]], items: [
        { k: 'planks', s: [0, 25.25], y: [13.2, 17.7, 21.85], c: RED },
        block(16.4, 24.4, 0.03, 0.14, 13.8, 16.9, [0.1, 0.035, 0.022]), block(16.2, 24.6, 0.03, 0.26, 16.9, 17.02, STEEL), win(16.9, 18.5, 14.7, 15.95, { frame: STEEL, n: 1, o: 0.14 }), win(18.65, 20.3, 14.7, 15.95, { frame: STEEL, n: 1, o: 0.14 }),
        win(2.2, 3.3, 14.95, 15.4, { frame: BLACK, n: 1 }), block(-0.02, 0.1, 0.1, 0.22, 13.6, 17.4, STEEL)
      ] }
    ],
    doors2: [{ on: [[1701.25, -1720.95], [1676.14, -1723.74]], s: 12.63, w: 3, colour: [0.09, 0.03, 0.02], garage: true, barn: true }],
    yard: { on: [[1676.14, -1723.74], [1672.82, -1693.86]], s: [6, 26.5], o: 5, cows: [[9.2, 2.6, 0], [13.4, 3.3, 1], [17.2, 1.9, 0], [20.6, 3.4, 0], [23.6, 2.4, 1]] },
    wood: { on: [[1672.82, -1693.86], [1697.92, -1691.07]], piles: [[1, 5.6, 1.25], [5.9, 9.4, 1.6], [10.6, 14.3, 2.7]] }
  }
};

const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.02;
/** The quarter's houses with what the photographs show of them (after js/house-heights.js: these heights are the real ones) */
export function withPhotos(houses) {
  for (const h of houses) {
    const P = PHOTOS[h.id];
    if (!P) continue;
    for (const k of ['timber', 'colour', 'shutters', 'balconies', 'doors', 'chimneys', 'modern']) if (P[k]) h[k] = P[k]; else if (P[k] === null && k === 'timber') delete h.timber;
    if (P.doors2) h.doors = P.doors2;
    if (P.allLogs) Object.assign(h.parts[0], { timber: 'all', colour: P.allLogs });
    h.hand = 'photo'; h.extra = true;
    h.bare = P.fronts.filter((f) => !f.keep).map((f) => f.on);
  }
  return houses;
}
/** Whether a wall is one of a house's that its photograph's pieces stand on (js/house-group.js: no windows of its own) */
export const isBare = (house, a, b) => (house.bare || []).some(([p, q]) => (same(p, a) && same(q, b)) || (same(p, b) && same(q, a)));

/** Draws a house's pieces; `frame`: the quarter's wallOut, `skin`: js/house-group.js' */
export function buildPhoto(B, house, skin, frame) {
  const P = PHOTOS[house.id], at = (F, s, o, y) => [F.a[0] + F.u[0] * s + F.n[0] * o, y, F.a[1] + F.u[1] * s + F.n[1] * o];
  // (a box on a wall without its back, a flat one its front and its edges' ends only: a quarter keeps under 18,000 triangles)
  const box = (F, s0, s1, o0, o1, y0, y1, c) => {
    if (o0 > 0.12 || o0 < -0.12) { B.box('trim', F, s0, s1, o0, o1, y0, y1, c); return; }
    const q = (...p) => B.quad('trim', ...p.map((v) => at(F, ...v)), undefined, { colour: c });
    q([s0, o1, y0], [s1, o1, y0], [s1, o1, y1], [s0, o1, y1]);
    if (o1 - o0 < 0.055) return;
    q([s0, o0, y0], [s0, o1, y0], [s0, o1, y1], [s0, o0, y1]); q([s1, o1, y0], [s1, o0, y0], [s1, o0, y1], [s1, o1, y1]);
    q([s0, o1, y1], [s1, o1, y1], [s1, o0, y1], [s0, o0, y1]); q([s0, o0, y0], [s1, o0, y0], [s1, o1, y0], [s0, o1, y0]);
  };
  // a face before the wall whose top may slope from its left to its right end
  const face = (F, bucket, s0, s1, o, y0, yl, yr, opt, uvs) => B.quad(bucket, at(F, s0, o, y0), at(F, s1, o, y0), at(F, s1, o, yr), at(F, s0, o, yl), uvs, opt);
  // boards standing upright: the walls' courses turned
  const upright = (F, s0, s1, o, y0, yl, yr, c, wide = 0.2) => face(F, 'walls', s0, s1, o, y0, yl, yr, { colour: c }, [s0, s1, s1, s0].map((s) => [0, skin.logs([0, 0], [(s * 0.2) / wide, 0, 0, 0])[0][1]]));
  const draw = {
    win(F, { s: [s0, s1], y: [y0, yl, yr], n, frame, bar, leaf, sill, cloth, o = 0 }) {
      const w = 0.09, k = (yr - yl) / (s1 - s0), top = (s) => yl + k * (s - s0);
      face(F, 'trim', s0 - w, s1 + w, o + 0.03, y0 - w, yl + w, yr + w, { colour: frame });
      face(F, 'glass', s0, s1, o + 0.06, y0, yl, yr);
      // (curtains drawn from both sides, or a blind over the whole pane)
      if (cloth) { const m = (s0 + s1) / 2, q = ((s1 - s0) / 2) * cloth; for (const [a, b] of [[s0, s0 + q], [s1 - q, s1]]) if (cloth < 1 || a < m) face(F, 'trim', a, cloth < 1 ? b : s1, o + 0.066, y0, yl, yr, { colour: CLOTH }); }
      for (let i = 1; i < n; i++) { const s = s0 + ((s1 - s0) * i) / n; face(F, 'trim', s - 0.035, s + 0.035, o + 0.08, y0, top(s), top(s), { colour: frame }); }
      if (bar) box(F, s0, s1, o + 0.05, o + 0.1, bar - 0.04, bar + 0.04, frame);
      if (leaf) { box(F, s0 - 0.02, s0 + 0.3, 0.05, 0.1, y0, yl, SHUTTER); box(F, s0 + 0.3, s1, 0.07, 0.09, (y0 + yl) / 2 + 0.12, (y0 + yl) / 2 + 0.16, frame); }
      if (sill) box(F, s0 - 0.12, s1 + 0.12, 0, 0.16, y0 - 0.16, y0 - 0.05, SHUTTER);
    },
    shut(F, { s: [s0, s1], y: [y0, y1], c }) {
      const m = (s0 + s1) / 2;
      box(F, s0 - 0.04, s1 + 0.04, 0, 0.03, y0 - 0.04, y1 + 0.04, c.map((v) => v * 0.6));
      for (const [a, b] of s1 - s0 > 0.9 ? [[s0, m - 0.02], [m + 0.02, s1]] : [[s0, s1]]) box(F, a, b, 0.03, 0.07, y0, y1, c);
    },
    board: (F, { s: [s0, s1], y: [y0, yl, yr], c }) => face(F, 'walls', s0, s1, 0.02, y0, yl, yr, { colour: c }, skin.logs([s0, s1], [y0, y0, yr, yl])),
    block: (F, { s, o, y, c }) => box(F, ...s, ...o, ...y, c),
    // upright planks over a whole wall; three heights: a gable's
    planks(F, { s: [s0, s1], y: [y0, y1, peak], c }) {
      if (peak === undefined) return upright(F, s0, s1, 0.012, y0, y1 - 0.1, y1 - 0.1, c, 0.28);
      const m = (s0 + s1) / 2;
      upright(F, s0, m, 0.012, y0, y1 - 0.12, peak - 0.12, c, 0.28); upright(F, m, s1, 0.012, y0, peak - 0.12, y1 - 0.12, c, 0.28);
      return undefined;
    },
    // a balcony: its slab and its rail (planks lying, boards upright or thin bars)
    rail(F, { s: [s0, s1], y: [y], depth: d, style, c, h }) {
      box(F, s0, s1, 0, d, y - 0.16, y, c);
      const sides = [wallFrame([at(F, s0, 0, 0)[0], at(F, s0, 0, 0)[2]], [at(F, s0, d, 0)[0], at(F, s0, d, 0)[2]]), wallFrame([at(F, s1, d, 0)[0], at(F, s1, d, 0)[2]], [at(F, s1, 0, 0)[0], at(F, s1, 0, 0)[2]])];
      for (const [G, a, b, o] of [[F, s0, s1, d], [sides[0], 0, d, 0], [sides[1], 0, d, 0]]) {
        if (style === 'boards') { upright(G, a, b, o, y - 0.1, y + h - 0.05, y + h - 0.05, c, 0.14); box(G, a, b, o - 0.05, o - 0.01, y - 0.1, y + h - 0.05, c); }
        if (style === 'slats') for (let i = 0; i < 4; i++) box(G, a, b, o - 0.05, o, y + 0.04 + i * 0.25, y + 0.2 + i * 0.25, c);
        if (style === 'bars') { box(G, a, b, o - 0.03, o, y + 0.1, y + 0.14, c); for (let q = a; q <= b + 0.01; q += 0.24) box(G, q - 0.01, q + 0.01, o - 0.025, o - 0.005, y + 0.1, y + h, c); }
        box(G, a - 0.03, b + 0.03, o - 0.07, o + 0.03, y + h - 0.05, y + h + 0.02, c);
      }
    },
    // a dormer of logs standing out to the eaves, its little gable and roof, a window to the floor behind a small balcony
    dormer(F, { s: [s0, s1] }) {
      const o = 1.02, m = (s0 + s1) / 2, foot = 24.05, eave = 26.5, peak = 27.55, a = s0 - 0.15, b = s1 + 0.15, w = 1.3;
      const logs = (G, q0, q1, oo, y0, yl, yr) => face(G, 'walls', q0, q1, oo, y0, yl, yr, { colour: LOG }, skin.logs([q0, q1], [y0, y0, yr, yl]));
      logs(F, a, m, o, foot, eave, peak - 0.1); logs(F, m, b, o, foot, peak - 0.1, eave);
      for (const [p, q] of [[at(F, a, -1, 0), at(F, a, o, 0)], [at(F, b, o, 0), at(F, b, -1, 0)]]) logs(wallFrame([p[0], p[2]], [q[0], q[2]]), 0, o + 1, 0, foot, eave, eave);
      B.quad('trim', at(F, a, 0, foot), at(F, b, 0, foot), at(F, b, o, foot), at(F, a, o, foot), undefined, { colour: END });
      draw.win(F, win(s0 + 0.2, s1 - 0.2, foot + 0.15, 25.9, { frame: POST, o }));
      draw.rail(F, rail(s0 - 0.1, s1 + 0.1, foot + 0.05, o + 0.45, 'bars', BLACK));
      for (const e of [-1, 1]) {
        const R = [at(F, m, o + 0.4, peak), at(F, m, -4.4, peak), at(F, m + e * w, -2.1, eave), at(F, m + e * w, o + 0.4, eave)], D = R.map(([x, y, z]) => [x, y - 0.16, z]);
        B.quad('roof', ...(e > 0 ? [R[0], R[3], R[2], R[1]] : R)); B.quad('trim', ...(e > 0 ? D : [D[0], D[3], D[2], D[1]]), undefined, { colour: END });
        B.quad('trim', ...(e > 0 ? [D[0], D[3], R[3], R[0]] : [D[3], D[0], R[0], R[3]]), undefined, { colour: [0.12, 0.07, 0.04] });
        B.quad('trim', ...(e > 0 ? [D[3], D[2], R[2], R[3]] : [D[2], D[3], R[3], R[2]]), undefined, { colour: [0.12, 0.07, 0.04] });
      }
    },
    // the logs' ends crossed at a corner
    ends(F, { s, y: [y0, y1] }) { for (let y = y0, i = 0; y < y1; y += 0.3, i++) box(F, s - 0.13, s + 0.13, 0, i % 2 ? 0.16 : 0.24, y + 0.02, y + 0.28, i % 2 ? LOG : END); }
  };
  for (const f of P.fronts) { const F = frame(house, ...f.on); for (const it of f.items) draw[it.k](F, it); }
  for (const b of P.boxes || []) {
    const F = frame(house, ...b.on);
    box(F, ...b.s, ...b.o, ...b.y, LARCH);
    draw.win(F, win(b.s[0] + 1, b.s[0] + 2.4, 32.75, 33.75, { frame: FRAME, o: b.o[1] })); draw.win(F, win(b.s[1] - 2.4, b.s[1] - 1, 32.75, 33.75, { frame: FRAME, o: b.o[1] }));
    const y = b.y[1], [s0, s1] = [b.s[0] - 0.35, b.s[1] + 0.35], o1 = b.o[1] + 0.5;
    box(F, s0, s1, b.o[0], o1, y, y + 0.16, [0.12, 0.07, 0.04]);
    B.quad('roof', at(F, s0, o1, y + 0.17), at(F, s1, o1, y + 0.17), at(F, s1, b.o[0], y + 0.3), at(F, s0, b.o[0], y + 0.3));
  }
  if (P.pipe) { const [x, z, y] = P.pipe, F = wallFrame([x - 0.13, z], [x + 0.13, z]); box(F, 0, 0.26, -0.13, 0.13, 26.8, y, STEEL); box(F, -0.05, 0.31, -0.18, 0.18, y, y + 0.08, BLACK); }
  if (P.yard) yard(B, frame(house, ...P.yard.on), P.yard, skin.ground, at);
  if (P.wood) woodpiles(B, frame(house, ...P.wood.on), P.wood.piles, skin.ground, at);
}

/** The stretches of the yard's fence: [ax, az, bx, bz] */
function fenceLines(F, { s: [s0, s1], o }) {
  const p = (s, q) => [F.a[0] + F.u[0] * s + F.n[0] * q, F.a[1] + F.u[1] * s + F.n[1] * q], c = [p(s0, 0.3), p(s0, o), p(s1, o), p(s1, 0.3)];
  return [0, 1, 2].map((i) => [...c[i], ...c[i + 1]]);
}
// The cows' yard before the shed: a fence of galvanised tubes, brown cattle behind it
function yard(B, F, Y, ground, at) {
  for (const [ax, az, bx, bz] of fenceLines(F, Y)) {
    const G = wallFrame([ax, az], [bx, bz]), n = Math.max(1, Math.round(G.len / 2.6));
    const g = Array.from({ length: n + 1 }, (_, i) => ground(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n));
    for (let i = 0; i <= n; i++) B.box('trim', G, (G.len * i) / n - 0.035, (G.len * i) / n + 0.035, -0.035, 0.035, g[i] - 0.2, g[i] + 1.35, STEEL);
    for (let i = 0; i < n; i++) for (const h of [0.35, 0.65, 0.95, 1.27]) B.box('trim', G, (G.len * i) / n, (G.len * (i + 1)) / n, -0.02, 0.02, (g[i] + g[i + 1]) / 2 + h - 0.02, (g[i] + g[i + 1]) / 2 + h + 0.02, STEEL);
  }
  const coats = [[0.13, 0.095, 0.07], [0.075, 0.05, 0.036], [0.17, 0.125, 0.09]];
  Y.cows.forEach(([s, o, back], i) => {
    const p = at(F, s, o, 0), y = ground(p[0], p[2]), c = coats[i % 3], pale = [0.33, 0.28, 0.23], e = back ? -1 : 1, a = 0.25 * Math.sin(i * 2.4);
    const u = [F.u[0] * e * Math.cos(a) + F.n[0] * Math.sin(a), F.u[1] * e * Math.cos(a) + F.n[1] * Math.sin(a)], G = wallFrame([p[0], p[2]], [p[0] + u[0], p[2] + u[1]]);
    const b = (s0, s1, o0, o1, y0, y1, k = c) => B.box('trim', G, s0, s1, o0, o1, y + y0, y + y1, k);
    b(-0.8, 0.75, -0.3, 0.3, 0.68, 1.32); b(-0.7, 0.55, -0.35, 0.35, 0.76, 1.2); b(-0.86, -0.8, -0.22, 0.22, 0.85, 1.3); // the barrel, the rump
    for (const q of [-0.68, 0.52]) for (const w of [-0.24, 0.12]) { b(q, q + 0.14, w, w + 0.12, 0.08, 0.72); b(q - 0.01, q + 0.16, w - 0.01, w + 0.13, 0, 0.08, BLACK); }
    b(0.7, 1.02, -0.15, 0.15, 0.88, 1.36); b(0.98, 1.34, -0.13, 0.13, 0.92, 1.3); b(1.34, 1.46, -0.11, 0.11, 0.92, 1.1, pale); b(1.42, 1.47, -0.08, 0.08, 0.95, 1.06, BLACK); // neck, head, muzzle
    for (const w of [-1, 1]) { b(1.0, 1.08, Math.min(w * 0.12, w * 0.32), Math.max(w * 0.12, w * 0.32), 1.18, 1.27, c); b(1.03, 1.08, Math.min(w * 0.08, w * 0.13), Math.max(w * 0.08, w * 0.13), 1.28, 1.42, pale); }
    b(-0.9, -0.86, -0.025, 0.025, 0.45, 1.25); b(-0.45, -0.15, -0.14, 0.14, 0.56, 0.7, pale); // the tail, the udder
  });
}
// Split logs stacked along the gable, sheets over them; the last one a tall round stack
function woodpiles(B, F, piles, ground, at) {
  piles.forEach(([s0, s1, h], k) => {
    const p = at(F, (s0 + s1) / 2, 1, 0), y = ground(p[0], p[2]) - 0.1, rows = Math.round(h / 0.2), last = k === piles.length - 1;
    for (let r = 0; r < rows; r++) {
      const f = r / rows, cut = last ? (1 - Math.sqrt(Math.max(0, 1 - f * f * 0.9))) * (s1 - s0) * 0.5 : 0, n = Math.round((s1 - s0 - 2 * cut) / 0.42);
      for (let i = 0; i < n; i++) { const w = (s1 - s0 - 2 * cut) / n, a = s0 + cut + i * w, v = 0.8 + 0.35 * ((i * 7 + r * 5 + k) % 6) / 5; const y0 = y + r * (h / rows), y1 = y0 + h / rows - 0.02, o = 1.46 + 0.04 * ((i + r) % 2); B.quad('trim', at(F, a + 0.015, o, y0), at(F, a + w - 0.015, o, y0), at(F, a + w - 0.015, o, y1), at(F, a + 0.015, o, y1), undefined, { colour: WOOD.map((q) => q * v) }); }
      B.box('trim', F, s0 + cut, s1 - cut, 0.45, 1.44, y + r * (h / rows), y + (r + 1) * (h / rows), [0.13, 0.085, 0.05]);
    }
    if (!last) B.box('trim', F, s0 - 0.1, s1 + 0.1, 0.35, 1.65, y + h, y + h + 0.07, TARP);
    else B.box('trim', F, s0 + 0.9, s1 - 0.9, 0.35, 1.6, y + h, y + h + 0.06, TARP);
  });
}
/** What stops one round the shed: the fence and the firewood (thin boxes, js/buildings.js) */
export function shedColliders(ground) {
  const P = PHOTOS.w127047349, F = wallFrame(...P.yard.on), W = wallFrame(...P.wood.on), out = [];
  const add = (ax, az, bx, bz, hz, h) => {
    const len = Math.hypot(bx - ax, bz - az), cs = (bx - ax) / len, sn = -(bz - az) / len, cx = (ax + bx) / 2, cz = (az + bz) / 2, hx = len / 2, y = ground(cx, cz);
    const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
    out.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y - 0.3, minY: y - 0.3, maxY: y + h, obb: { cx, cz, hx, hz, cs, sn } });
  };
  for (const l of fenceLines(F, P.yard)) add(...l, 0.06, 1.35);
  for (const [s0, s1, h] of P.wood.piles) { const q = (s) => [W.a[0] + W.u[0] * s + W.n[0] * 0.95, W.a[1] + W.u[1] * s + W.n[1] * 0.95]; add(...q(s0), ...q(s1), 0.52, h); }
  return out;
}
