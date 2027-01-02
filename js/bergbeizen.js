import { SHOP_EXCLUSIONS } from './shops.js';
import { addLevelArea, groundHeight } from './terrain.js';
import { wallFrame } from './spital-data.js';
import { BLACK, BOARD, CLOTH, DARK, FRAME, LOG_END, OLD, RAIL, RED, STEEL, WHITE, at, thinWall, tools } from './beiz-kit.js';

// js/bergbeizen.js
// The mountain restaurants of the ski areas: what stands on their walls and their terraces, over the engine's houses
// (js/house-group.js, `hand` with `extra`; the pieces: js/beiz-kit.js). After the pictures Graubünden Ferien and Destination
// Davos Klosters show of them (looked at on 26 December 2026), the terraces, bars and tables where swisstopo's aerial picture has
// them, the levels off the surface model. Guessed: the walls to the slope, which no picture shows.
//
// A site: `decks` { y, ring, foot: how far its boards reach down }, `rails` [from, to, level, kind], `solids` [from, to, y0, y1] what
// else stops one, `draw(T, B)`. A wall's frame counts from its left end to its right one, seen from before it: a south wall from
// west to east, a west wall from north to south, a north wall from east to west, an east wall from south to north.

const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const W = wallFrame, HONEY = [0.27, 0.15, 0.075], GOLD = [0.5, 0.33, 0.14], GREEN = [0.05, 0.13, 0.08], ORANGE = [0.46, 0.04, 0.025], BLUE = [0.05, 0.16, 0.42], DOOR = [0.4, 0.05, 0.04];
/** `n` windows side by side between s0 and s1 */
const band = (T, F, s0, s1, n, y0, y1, opt = {}) => { const w = (s1 - s0) / n; for (let i = 0; i < n; i++) T.win(F, s0 + i * w + 0.14, s0 + (i + 1) * w - 0.14, y0, y1, opt); };

// --- The Jatzhütte --------------------------------------------------------------------------------------------------------------
const jatz = {
  decks: [
    { y: 941.85, ring: rect(1778.2, 3194.75, 1786.7, 3201.7), foot: 2 }, { y: 941.85, ring: rect(1778.2, 3201.7, 1801.3, 3214.4), foot: 4.5 },
    { y: 941.85, ring: rect(1801.3, 3202, 1812.2, 3206.9), foot: 5 }, { y: 941.85, ring: rect(1808.1, 3198.6, 1812.2, 3202), foot: 2.4 }
  ],
  rails: [
    [[1778.2, 3194.75], [1778.2, 3196], 941.85, 'planks'], [[1778.2, 3199], [1778.2, 3204.4], 941.85, 'planks'], [[1778.2, 3210.2], [1778.2, 3214.4], 941.85, 'planks'], [[1778.2, 3214.4], [1801.3, 3214.4], 941.85, 'wall'],
    [[1801.3, 3214.4], [1801.3, 3206.9], 941.85, 'planks'], [[1801.3, 3206.9], [1812.2, 3206.9], 941.85, 'planks'], [[1812.2, 3206.9], [1812.2, 3201.8], 941.85, 'planks']
  ],
  solids: [[[1792.1, 3205.5], [1797.1, 3205.5], 941.85, 942.8], [[1797.1, 3205.5], [1797.1, 3210.5], 941.85, 942.8], [[1797.1, 3210.5], [1792.1, 3210.5], 941.85, 942.8], [[1792.1, 3210.5], [1792.1, 3205.5], 941.85, 942.8]],
  draw(T) {
    const { box, win, door, ends, table, counter, hut, chair, palm, flag, steps, parasol } = T, y = 941.85;
    // the terrace's front: the south gable with its big panes, the wing beside it, the gable end in the corner
    { const F = W([1794.4, 3202.5], [1808.1, 3202]); band(T, F, 0.6, 4.8, 2, y + 0.9, y + 2.3, { n: 3 }); door(F, 5.7, 7.5, y, y + 2.15); band(T, F, 8.3, 13, 2, y + 0.9, y + 2.3, { n: 3 }); win(F, 5, 8.2, y + 3.6, y + 4.7, { n: 4 }); for (const s of [0.15, F.len - 0.15]) ends(F, s, y, y + 3); box(F, 0.3, F.len - 0.3, 0, 0.2, y + 3.05, y + 3.3, LOG_END); }
    { const F = W([1786.8, 3201.9], [1794.4, 3201.6]); band(T, F, 0.7, 6.9, 3, y + 0.9, y + 2.2); ends(F, 0.15, y, y + 3.6); }
    { const F = W([1786.6, 3194.6], [1786.8, 3201.9]); win(F, 1, 3.4, y + 0.9, y + 2.2, { n: 3 }); door(F, 4.4, 5.5, y, y + 2.1); win(F, 2.8, 4.6, y + 3.5, y + 4.5); }
    { const F = W([1779.4, 3194.8], [1786.6, 3194.6]); band(T, F, 0.6, 6.8, 3, y + 0.9, y + 2.2); ends(F, 0.15, y, y + 3.2); }
    // the two gables to the west, the long wall to the east, the boarded gable in the corner and the back
    { const F = W([1778.6, 3177.1], [1779.4, 3194.8]); band(T, F, 0.9, 16.8, 6, 941.9, 943.1); for (const s of [2.4, 12.4]) win(F, s - 0.8, s + 0.8, 944.9, 945.9); ends(F, 0.15, 939.8, 946); ends(F, F.len - 0.15, 940.9, 944.9); }
    { const F = W([1812.1, 3198.5], [1811.5, 3184.2]); band(T, F, 1, 13.4, 5, 942, 943.2); ends(F, 0.15, 940.6, 944.3); ends(F, F.len - 0.15, 940.6, 944.3); }
    { const F = W([1795.5, 3184.9], [1795.2, 3177]); T.upright(F, 0.2, F.len - 0.1, 0.03, 941.2, 945.6, 945.6, [0.26, 0.1, 0.05]); win(F, 3.4, 4.5, 943.4, 944.4); }
    { const F = W([1811.5, 3184.2], [1795.5, 3184.9]); band(T, F, 1, 8, 3, 942.2, 943.3); win(F, 9.6, 11, 944.9, 945.9); }
    { const F = W([1795.2, 3177], [1778.6, 3177.1]); band(T, F, 1.5, 15, 5, 942.2, 943.3); }
    // the square bar with its boarded counter, the tables all round it
    counter([[1797.1, 3210.5], [1797.1, 3205.5], [1792.1, 3205.5], [1792.1, 3210.5], [1797.1, 3210.5]].reverse(), y, { front: LOG_END, top: GOLD });
    box(W([1793.7, 3208], [1795.5, 3208]), 0, 1.8, -0.5, 0.5, y, y + 1.3, STEEL);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) if (i < 3 || k > 2) table(1780.3 + i * 2.9 + (i > 2 ? 1.3 : 0), 3204 + k * 2.7, y, Math.PI / 2);
    for (const x of [1803.6, 1806.8, 1810]) table(x, 3205, y); table(1799.4, 3204.2, y, Math.PI / 2); table(1799.4, 3211.8, y, Math.PI / 2); table(1781.6, 3198, y, Math.PI / 2); table(1784.2, 3198, y, Math.PI / 2);
    // the store at the terrace's west side, steps up from the snow on both sides
    hut([1775.2, 3210], [1778.9, 3210], 5.4, 940, 2.3, { hatch: false }); steps([1778.2, 3196], [1778.2, 3199], [-1, 0], 940.7, y); steps([1812.2, 3198.7], [1812.2, 3201.7], [1, 0], 940.4, y);
    // palms in their tubs, flags; the deck chairs on the snow to the east
    palm(1791.2, 3203.4, y); palm(1798.4, 3203.4, y); palm(1800.4, 3213.5, y, 2.1); flag(1779, 3213.6, y, WHITE, 7); flag(1790, 3213.8, y, RED); flag(1811.6, 3206.3, y, WHITE);
    for (let i = 0; i < 6; i++) for (const x of [1814.4, 1816.9]) chair(x, 3185.6 + i * 2.3, 940.6, Math.PI / 2, i % 3 ? CLOTH : [0.35, 0.24, 0.16]);
    parasol(1783, 3206.6, y, 1.6, CLOTH, WHITE);
  }
};

// --- The Bergrestaurant Jatzmeder and the Wunder-Bar at the Rinerhorn ----------------------------------------------------------------
const J = 496.02; // (over the snow on the paving)
const jatzmeder = {
  decks: [
    { y: J, ring: [[-1881.4, 5730], [-1868, 5730], [-1868, 5739.4], [-1879.4, 5739.4], [-1882, 5736.6]], foot: 3.2 }, { y: J, ring: [[-1874.6, 5739.4], [-1868, 5739.4], [-1868, 5745.6], [-1874.6, 5745.4]], foot: 1.2 },
    { y: J, ring: [[-1879.4, 5699], [-1876.2, 5698.8], [-1878.8, 5730], [-1881.4, 5730]], foot: 3.4 }
  ],
// (the corner towards the sledge run's start, which lies at the terrace's foot, is cut off)
  rails: [[[-1879.4, 5699], [-1882, 5736.6], J, 'planks'], [[-1882, 5736.6], [-1879.4, 5739.4], J, 'planks'], [[-1879.4, 5739.4], [-1874.6, 5739.4], J, 'planks'], [[-1874.6, 5739.4], [-1874.6, 5745.4], J, 'planks'], [[-1874.6, 5745.4], [-1870.4, 5745.6], J, 'planks']],
  solids: [],
  draw(T, B) {
    const { box, win, door, face, upright, table, parasol } = T;
    // the gable to the terrace: glazed between its posts, the open truss under the roof's edge
    { const F = W([-1878.83, 5729.27], [-1860.92, 5730.88]), L = F.len, m = 12.4, foot = J, top = (s) => (s < m ? 498.95 + (s * 1.95) / m : 500.9 - ((s - m) * 1.25) / (L - m));
      for (let s = 0.5; s < 13; s += 2.5) { win(F, s + 0.1, s + 2.3, foot + 0.6, foot + 2.5, { n: 2, frame: OLD }); } door(F, 13.6, 15.2, foot, foot + 2.2); win(F, 15.7, 17.3, foot + 0.9, foot + 2.2, { frame: OLD });
      face(F, 'glass', 6.6, m, 0.05, foot + 3.05, top(6.6) - 0.5, top(m) - 0.45); face(F, 'glass', m, 16.2, 0.05, foot + 3.05, top(m) - 0.45, top(16.2) - 0.5);
      for (const s of [6.6, 9.5, m, 14.4, 16.2]) box(F, s - 0.08, s + 0.08, 0.05, 0.16, foot + 2.9, top(s) - 0.35, FRAME); box(F, 0, L, 0, 0.2, foot + 2.72, foot + 3, LOG_END);
      // the roof stands forward over it on four posts
      for (const s of [0.6, 6.4, 11.6, 17.2]) box(F, s, s + 0.26, 2, 2.26, foot - 0.4, top(s) - 0.35, OLD); box(F, 0.4, L - 0.2, 2, 2.24, foot + 2.7, foot + 2.95, OLD);
      for (const [s0, s1] of [[-0.9, m], [m, L + 0.9]]) {
        const P = (s, o, d) => at(F, s, o, top(s) + d), q = [P(s0, 0, 0.12), P(s0, 2.8, 0.12), P(s1, 2.8, 0.12), P(s1, 0, 0.12)], u = q.map(([x, y, z]) => [x, y - 0.24, z]);
        B.quad('roof', ...q); B.quad('trim', u[3], u[2], u[1], u[0], undefined, { colour: LOG_END }); B.quad('trim', u[1], u[2], q[2], q[1], undefined, { colour: OLD });
      } }
    // the gallery's long row of windows, the street side
    { const F = W([-1876.29, 5698.59], [-1878.83, 5729.27]); band(T, F, 0.8, 29.6, 12, J + 0.8, J + 2.2, { frame: OLD }); for (let s = 0.6; s < 30; s += 4.8) box(F, s, s + 0.18, 1.5, 1.68, J, J + 2.9, OLD); }
    { const F = W([-1860.92, 5730.88], [-1857.9, 5694.5]); band(T, F, 1, 16, 6, 497, 498.2, { frame: OLD }); band(T, F, 20, 35, 6, 497, 498.2, { frame: OLD }); upright(F, 17.4, 19.2, 0.05, 495.8, 498, 498, BOARD); }
    for (let i = 0; i < 3; i++) for (let k = 0; k < (i ? 5 : 2); k++) table(i ? -1876.4 + i * 3.1 : -1878, 5734.6 + k * 2.45, J, Math.PI / 2, k === 1 ? RED : null);
    for (const [x, z, r] of [[-1876.2, 5735.4, 2], [-1871.4, 5735.8, 2], [-1871.6, 5740.8, 2]]) parasol(x, z, J, r);
    for (let i = 0; i < 6; i++) table(-1880.1 - i * 0.36, 5706 + i * 4.3, J, Math.PI / 2, null, 0.7);
  }
};
const K = 496.1;
const wunderbar = {
  decks: [{ y: K, ring: rect(-1857.9, 5739.6, -1854.7, 5751.9), foot: 0.6 }, { y: K, ring: rect(-1854.7, 5747.2, -1851.4, 5751.9), foot: 0.6 }],
  rails: [[[-1857.9, 5739.6], [-1857.9, 5746], K, 'planks'], [[-1857.9, 5751.9], [-1851.4, 5751.9], K, 'planks'], [[-1851.4, 5751.9], [-1851.4, 5749.6], K, 'planks']],
  solids: [[[-1856.3, 5744.6], [-1856.3, 5748.3], K, K + 1.1], [[-1856.3, 5748.3], [-1851.5, 5748.3], K, K + 1.1]],
  draw(T) {
    // a bar under a saddle roof: open to the terrace over its counter, dark within, its board under the gable
    const { box, face, counter, table, win } = T, S = W([-1854.95, 5747.15], [-1849.9, 5747.41]), V = W([-1854.4, 5736.83], [-1854.95, 5747.15]);
    face(S, 'trim', 0.3, S.len - 0.3, 0.03, K + 0.9, K + 2.4, K + 2.4, { colour: DARK }); face(V, 'trim', 6.6, 10, 0.03, K + 0.9, K + 2.4, K + 2.4, { colour: DARK }); win(V, 1.4, 4.6, K + 0.9, K + 2, { n: 3 });
    counter([[-1856.3, 5744.6], [-1856.3, 5748.3], [-1851.5, 5748.3]], K, { front: LOG_END, top: BOARD });
    box(S, 1, S.len - 1, 0.03, 0.1, K + 2.55, K + 3.15, BLUE); for (let i = 0; i < 9; i++) box(S, 1.25 + i * 0.29, 1.4 + i * 0.29, 0.1, 0.12, K + 2.68 + (i % 2) * 0.06, K + 3 - (i % 3) * 0.05, GOLD);
    { const F = W([-1849.9, 5747.41], [-1849.36, 5737.1]); win(F, 3, 4.6, K + 1, K + 2); win(F, 6, 7.6, K + 1, K + 2); }
    for (const [x, z, a] of [[-1856.5, 5741.6, Math.PI / 2], [-1855.6, 5750.6, 0], [-1852.9, 5750.6, 0]]) table(x, z, K, a, null, 0.8);
  }
};

// --- Der Gipfel on the Weissfluh ----------------------------------------------------------------------------------------------------
const gipfel = {
  decks: [{ y: 1267.75, ring: [[-2768.6, -4246], [-2764.3, -4244.8], [-2761.7, -4241.6], [-2763.4, -4238.6], [-2766.6, -4238.4], [-2769.6, -4240.8]], foot: 2.4 }],
  rails: [[[-2769.6, -4240.8], [-2766.6, -4238.4], 1267.75, 'red'], [[-2766.6, -4238.4], [-2763, -4238.7], 1267.75, 'red'], [[-2768.6, -4246], [-2769.6, -4240.8], 1267.75, 'red']],
  solids: [],
  draw(T, B) {
    const { box, face, table, door } = T, y0 = 1267.55, y1 = 1270.35;
    // the glazed gallery on the two sides over the valley: red frames, leaning panes, a red sill, the glass over it on the south-west
    for (const [a, b, roof] of [[[-2762.46, -4238.29], [-2751.49, -4225.65], true], [[-2751.49, -4225.65], [-2741.21, -4234.56], false]]) {
      const F = W(a, b), L = F.len, n = Math.round(L / 1.55), out = 0.42;
      face(F, 'trim', 0, L, 0.02, y0 - 0.1, y1, y1, { colour: DARK });
      B.quad('glass', at(F, 0, out, y0), at(F, L, out, y0), at(F, L, 0.06, y1), at(F, 0, 0.06, y1));
      B.quad('trim', at(F, 0, 0, y0 - 0.02), at(F, L, 0, y0 - 0.02), at(F, L, out, y0 - 0.02), at(F, 0, out, y0 - 0.02), undefined, { colour: ORANGE });
      for (let i = 0; i <= n; i++) {
        const s = Math.min(L - 0.12, (L * i) / n), P = (d, o, y) => at(F, s + d, o, y), w = i % 4 ? 0.1 : 0.2;
        B.quad('trim', P(0, out + 0.05, y0), P(w, out + 0.05, y0), P(w, 0.11, y1), P(0, 0.11, y1), undefined, { colour: ORANGE });
        B.quad('trim', P(0, 0, y0), P(0, out + 0.05, y0), P(0, 0.11, y1), P(0, 0, y1), undefined, { colour: ORANGE }); B.quad('trim', P(w, out + 0.05, y0), P(w, 0, y0), P(w, 0, y1), P(w, 0.11, y1), undefined, { colour: ORANGE });
        if (roof) box(F, s, s + w, -2.7, 0, 1270.62, 1270.72, ORANGE);
      }
      box(F, -0.05, L + 0.05, 0, out + 0.14, y0 - 0.28, y0, ORANGE); box(F, -0.05, L + 0.05, 0, 0.22, y1 - 0.02, 1270.72, ORANGE); B.quad('trim', at(F, 0, 0.3, y0 + 0.85), at(F, L, 0.3, y0 + 0.85), at(F, L, 0.3, y0 + 0.93), at(F, 0, 0.3, y0 + 0.93), undefined, { colour: ORANGE });
      if (roof) { B.quad('glass', at(F, 0.1, 0, 1270.64), at(F, L - 0.1, 0, 1270.64), at(F, L - 0.1, -2.6, 1270.64), at(F, 0.1, -2.6, 1270.64)); for (const o of [-1.3, -0.1]) box(F, 0, L, o, o + 0.1, 1270.62, 1270.72, ORANGE); }
    }
    // the way out to the small terrace, its red rail, tables
    { const F = W([-2762.81, -4243.59], [-2760.56, -4241]); door(F, 1.4, 2.6, 1267.75, 1269.85, ORANGE); }
    for (const [a, b, y] of this.rails) { const F = W(a, b); for (const h of [0.35, 0.65, 0.95]) box(F, 0, F.len, -0.03, 0.03, y + h, y + h + 0.06, ORANGE); for (let i = 0; i < 4; i++) box(F, ((F.len - 0.07) * i) / 3, ((F.len - 0.07) * i) / 3 + 0.07, -0.035, 0.035, y - 0.1, y + 1.02, ORANGE); }
    for (const [x, z, c] of [[-2767.6, -4243.6, CLOTH], [-2765, -4242.6, RED], [-2766, -4240.2, CLOTH]]) table(x, z, 1267.75, 0.9, c, 0.75);
  }
};

// --- The Berghaus Strelapass ----------------------------------------------------------------------------------------------------------
const P0 = 791.05;
const LETTERS = { S: '111100111001111', T: '111010010010010', R: '110101110101101', E: '111100110100111', L: '100100100100111', A: '010101111101101', P: '110101110100100' };
const strelapass = {
  decks: [{ y: P0, ring: [[-2577.3, -1868.9], [-2542.8, -1870], [-2542.6, -1865.2], [-2577, -1864.3]], foot: 0.45 }],
  rails: [[[-2577, -1864.3], [-2542.6, -1865.2], P0, 'planks'], [[-2542.6, -1865.2], [-2542.8, -1869.8], P0, 'planks']],
  solids: [[[-2577, -1864.4], [-2542.6, -1865.3], 787, 791]],
  draw(T) {
    const { box, win, door, upright, table, render, parasol, stones, steps } = T, F = W([-2577, -1864.4], [-2542.6, -1865.3]), L = F.len;
    // under the terrace: field stones and white walls with red doors at the west end, posts and a green beam along the rest
    stones(F, 0, 3.4, 787.4, P0 - 0.35, 0.02); render(F, 3.4, 13, 0, 787.2, P0 - 0.35); for (const s of [4.6, 7.4, 9.6]) { box(F, s, s + 1.15, 0, 0.05, 788.7, P0 - 0.55, DOOR); }
    render(F, 13, L, -2.6, 786.9, P0 - 0.35); box(F, 0, L, -0.1, 0.12, P0 - 0.42, P0 - 0.1, GREEN); for (let s = 15.5; s < L; s += 4.6) box(F, s, s + 0.45, -0.45, 0, 786.6, P0 - 0.42, [0.5, 0.5, 0.47]);
    render(W([-2577.3, -1868.9], [-2577, -1864.4]), 0, 4.5, 0.02, 788, P0 - 0.35); render(W([-2542.6, -1865.3], [-2542.8, -1870]), 0, 4.7, 0.02, 787, P0 - 0.35);
    // the front: the west gable, the long glazed middle, the east gable with the name on its rail, upright boards beside it
    { const G = W([-2577.2, -1868.7], [-2568.4, -1869]); band(T, G, 0.6, 8.2, 4, P0 + 0.75, P0 + 1.95, { frame: DOOR }); win(G, 3.4, 5.2, 793.2, 793.9); }
    { const G = W([-2568.4, -1872], [-2553.4, -1872]); band(T, G, 0.3, 6, 3, P0 + 0.6, P0 + 1.95, { frame: OLD }); door(G, 6.4, 8, P0, P0 + 2.05); band(T, G, 8.4, 14.8, 3, P0 + 0.6, P0 + 1.95, { frame: OLD }); for (const s of [0.1, 4.6, 9.6, 14.5]) box(G, s, s + 0.2, 1.9, 2.1, P0, 793.25, OLD); }
    { const G = W([-2553.4, -1869.6], [-2542.7, -1869.8]); band(T, G, 0.5, 5.6, 3, P0 + 0.6, P0 + 1.95, { frame: OLD }); upright(G, 6.1, G.len, 0.04, P0, 794.5, 794.5, BOARD); win(G, 7.4, 9.2, P0 + 0.9, P0 + 1.9, { o: 0.05 }); }
    { const E = W([-2542.7, -1869.8], [-2542.8, -1880.6]); upright(E, 0, 4.6, 0.04, 789.6, 794.5, 794.5, BOARD); win(E, 6.2, 7.6, 792, 793); }
    { const word = 'STRELAPASS'; let s = 23; for (const c of word) { const m = LETTERS[c]; for (let i = 0; i < 15; i++) if (m[i] === '1') box(F, s + (i % 3) * 0.2, s + (i % 3) * 0.2 + 0.2, 0.1, 0.16, P0 + 1.75 - Math.floor(i / 3) * 0.2, P0 + 1.95 - Math.floor(i / 3) * 0.2, CLOTH); s += 0.8; } }
    for (let i = 0; i < 11; i++) table(-2569.4 + i * 2.35, -1867 - i * 0.05, P0, Math.PI / 2); for (const x of [-2572.6, -2574.9]) parasol(x, -1866.4, P0, 1.3);
    steps([-2577.2, -1868.4], [-2577.1, -1866.4], [-1, 0], 789.9, P0);
  }
};

// --- The Clavadeleralp ------------------------------------------------------------------------------------------------------------------
const C0 = 457.1;
const clavadel = {
  decks: [
    { y: C0, ring: [[-173.4, 2602], [-168.6, 2599.6], [-160.2, 2596.4], [-155.6, 2612.6], [-170.4, 2612.7]], foot: 3.8 }, { y: C0, ring: [[-170.4, 2612.7], [-155.6, 2612.6], [-153.4, 2619.8], [-162, 2622.4], [-167.4, 2623.9]], foot: 3.8 },
    { y: C0, ring: [[-168.6, 2599.6], [-166.8, 2594.6], [-165.2, 2592], [-162, 2590.4], [-160.2, 2596.4]], foot: 1 }
  ],
  rails: [[[-173.4, 2602.1], [-170.4, 2612.7], C0, 'planks'], [[-170.4, 2612.7], [-167.4, 2623.9], C0, 'planks'], [[-169.9, 2612.6], [-164.6, 2611.4], C0, 'planks'], [[-153.4, 2619.8], [-157, 2606.4], C0, 'wall']],
  solids: [[[-161.3, 2609.4], [-160.6, 2614.2], C0, C0 + 1.1], [[-160.6, 2614.2], [-157.6, 2616], C0, C0 + 1.1]],
  draw(T, B) {
    const { box, win, door, counter, hut, table, flag } = T, R = [[-179.18, 2590.39], [-180.91, 2595.49], [-178.53, 2600.32], [-173.43, 2602.05], [-168.6, 2599.67], [-166.87, 2594.57]];
    // windows all round the pavilion between its posts
    R.slice(0, -1).forEach((a, i) => { const F = W(a, R[i + 1]); if (i === 3) { win(F, 0.3, 1.7, C0 + 0.8, C0 + 2.3); door(F, 2, 3.2, C0, C0 + 2.1); win(F, 3.5, 5.1, C0 + 0.8, C0 + 2.3); } else band(T, F, 0.25, F.len - 0.25, 3, C0 + 0.8, C0 + 2.3); box(F, 0, F.len, 0, 0.12, C0 + 2.5, C0 + 2.72, OLD); });
    { const F = W([-165.26, 2592.16], [-168.15, 2582.54]); band(T, F, 0.8, 8.8, 3, C0 + 0.9, C0 + 2); } { const F = W([-168.15, 2582.54], [-179.31, 2586.09]); band(T, F, 1, 10.6, 4, C0 + 0.9, C0 + 2); }
    // the log bar under its low roof with the counter round it, sheepskins on the stools; the small store by the way in
    hut([-160.4, 2608.6], [-158.6, 2614.4], 4, C0, 1.95, { colour: HONEY, hatch: false }); counter([[-157.6, 2616], [-160.6, 2614.2], [-161.3, 2609.4]].reverse(), C0, { front: LOG_END }); hut([-163, 2595.6], [-159.6, 2595], 3.6, C0 - 0.2, 2, { hatch: false });
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) if (!(i === 2 && k === 2)) table(-169.4 + i * 3.1 + k * 0.55, 2603.4 + k * 2.7, C0, 0.05, i === 0 ? BLUE : null);
    for (const [x, z] of [[-166.6, 2615], [-165.8, 2618.2], [-162.4, 2618.4]]) table(x, z, C0, 0.05, x < -166 ? RED : null);
    // the weathered posts with the alp's name between two flags
    for (let i = 0; i < 12; i++) { const F = W([-156.6 + i * 0.26, 2619.6 - i * 0.05], [-156.38 + i * 0.26, 2619.6 - i * 0.05]); box(F, 0, 0.22, -0.1, 0.1, C0, C0 + 2 + ((i * 5) % 7) * 0.12, i % 2 ? [0.24, 0.21, 0.18] : [0.19, 0.165, 0.14]); }
    flag(-157.2, 2619.8, C0, WHITE, 5.6); flag(-153.4, 2619.2, C0, RED, 5.6); box(W([-162.1, 2611], [-162.1, 2611.6]), 0, 0.5, 0, 0.02, C0, C0 + 0.02, BLACK);
  }
};

// --- The Hubelhütte ---------------------------------------------------------------------------------------------------------------------
const H0 = 722.55;
const hubel = {
  decks: [
    { y: H0, ring: [[-1007.9, 5403.4], [-1002.3, 5404.7], [-1002.4, 5409.2], [-989.3, 5411], [-989.9, 5414.9], [-1010, 5410.8]], foot: 5.4 }, { y: H0, ring: [[-995.4, 5413.8], [-989.9, 5414.9], [-990.7, 5419.8], [-995.6, 5418.8]], foot: 2.6 }
  ],
  rails: [[[-1007.8, 5403.2], [-1010, 5410.8], H0, 'planks'], [[-1010, 5410.8], [-995.4, 5413.8], H0, 'planks'], [[-995.4, 5413.8], [-995.6, 5418.8], H0, 'planks'], [[-995.6, 5418.8], [-990.7, 5419.8], H0, 'planks']],
  solids: [[[-1002.1, 5404.8], [-1002.4, 5409.2], H0, 725], [[-1002.4, 5409.2], [-989.3, 5411], H0, 725], [[-989.3, 5411], [-988.4, 5407], H0, 725]],
  draw(T) {
    const { gable, win, door, table, counter, logs, box } = T, F = W([-1002.4, 5409.2], [-989.3, 5411]), y1 = 725;
    // the glazed front rooms under three small gables, the bar before them
    logs(F, 0, F.len, 0, H0 - 4, y1, y1, HONEY); logs(W([-1001.4, 5404], [-1002.4, 5409.2]), 0, 5.2, 0, H0 - 5, y1, y1, HONEY); logs(W([-989.3, 5411], [-988.2, 5406.6]), 0, 4.5, 0, H0 - 2, y1, y1, HONEY);
    for (const [s0, s1] of [[0, 4.4], [4.4, 8.8], [8.8, 13.2]]) { gable(F, s0, s1, 6, y1, 725.05, 726.2, HONEY); if (s0 === 4.4) door(F, 5.8, 7.2, H0, H0 + 2.05); else win(F, s0 + 0.5, s1 - 0.5, H0 + 0.7, H0 + 2.05, { n: 4 }); }
    counter([[-997.6, 5412.4], [-993.2, 5413]].reverse(), H0, { front: BLUE, seats: false }); box(W([-1002.3, 5404.8], [-1002.4, 5409.2]), 1.2, 3.2, 0, 0.05, H0 + 0.8, H0 + 2, DARK);
    for (const [x, z] of [[-1007.4, 5406], [-1004.6, 5406.6], [-1007.8, 5409], [-1004.6, 5409.7]]) table(x, z, H0, 0.2, null, 1.05); table(-993, 5417, H0, 0.2);
  }
};

// --- The Fuxägufer ----------------------------------------------------------------------------------------------------------------------
const F0 = 587.2;
const fux = {
  decks: [
    { y: F0, ring: [[520.27, 2183.42], [536.4, 2188.2], [534.8, 2193.4], [525.4, 2201.2], [517.13, 2198.89]], foot: 4.6 }, { y: F0, ring: [[534.8, 2193.4], [541.4, 2195.3], [542.2, 2200.6], [541.4, 2208.7], [523.3, 2203.3], [525.4, 2201.2]], foot: 2 }
  ],
  rails: [[[520, 2184.4], [517.13, 2198.89], F0, 'planks'], [[517.13, 2198.89], [525, 2201.2], F0, 'wall'], [[523.3, 2203.3], [532.6, 2206.1], F0, 'planks'], [[535.6, 2207], [541.4, 2208.7], F0, 'planks']],
  solids: [[[537.2, 2195], [535.8, 2200], F0, F0 + 1.1], [[535.8, 2200], [537.6, 2202.8], F0, F0 + 1.1], [[537.6, 2202.8], [540.4, 2202.6], F0, F0 + 1.1], [[540.4, 2202.6], [541.9, 2198], F0, F0 + 1.1]],
  draw(T) {
    const { gable, win, door, counter, table, chair, flag, hut, steps, logs, parasol, box } = T, L = [0.3, 0.15, 0.06];
    // the front of round logs under the eaves with its windows, the gabled porch
    { const F = W([518.75, 2182.96], [542.06, 2189.89]); band(T, F, 1, 11, 4, F0 + 0.8, F0 + 2.2); door(F, 12, 13.6, F0, F0 + 2.1); band(T, F, 14.2, 17.4, 1, F0 + 0.8, F0 + 2.2); band(T, F, 2, 17, 6, 590.2, 591.3); box(F, 0, 17.6, 0, 0.9, 589.55, 589.7, RAIL); for (const h of [0.35, 0.7, 1]) box(F, 0, 17.6, 0.85, 0.9, 589.7 + h - 0.12, 589.7 + h, LOG_END); }
    { const F = W([535.9, 2191.8], [542, 2193.7]), V = W([536.7, 2188.3], [535.9, 2191.8]), E = W([542, 2193.7], [543, 2190.2]), top = 591.6; logs(F, 0, F.len, 0, F0 - 1, top, top, L); logs(V, 0, V.len, 0, F0 - 1, top, top, L); logs(E, 0, E.len, 0, F0 - 1, top, top, L); gable(F, 0, F.len, 6.4, top - 0.4, top, 594.2, L); win(F, 0.6, 2.8, F0 + 0.8, F0 + 2.2, { n: 3 }); door(F, 3.5, 5, F0, F0 + 2.1); win(F, 2, 4.4, 590.6, 591.7, { n: 3 }); }
    // the bar's counter in a horseshoe, tables between it and the house
    counter([[537.2, 2195], [535.8, 2200], [537.6, 2202.8], [540.4, 2202.6], [541.9, 2198]], F0, { front: LOG_END, top: GOLD }); box(W([538, 2199.4], [539.6, 2199.4]), 0, 1.6, -0.5, 0.5, F0, F0 + 1.3, STEEL);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) if (!(i === 3 && k === 3)) table(521.6 + i * 3.4 - k * 0.75, 2187 + i * 1 + k * 3, F0, 0.29, (i + k) % 5 === 2 ? RED : null);
    for (const x of [528.6, 532.2]) table(x, 2202.8 + (x - 528.6) * 0.29, F0, 0.29); for (const [x, z] of [[524.4, 2190], [530.6, 2194.6]]) parasol(x, z, F0, 1.7);
    hut([544.4, 2196.2], [548.2, 2196.4], 4, 587.6, 2.3, { colour: L, hatch: true }); for (let i = 0; i < 4; i++) chair(541.9 - i * 0.45, 2203.6 + i * 1.3, F0, 0.3 - Math.PI / 2, i % 2 ? RED : CLOTH);
    steps([532.6, 2206.1], [535.6, 2207], [-0.29, 0.96], 586.6, F0); flag(518.2, 2198.4, F0, WHITE); flag(541, 2208.2, F0, BLUE);
  }
};

// --- The Berggasthaus Parsennhütte --------------------------------------------------------------------------------------------------------
// (after Destination Davos Klosters' winter picture from the south and the aerial picture of 2025, the roofs off the surface model)
const PH = 643.06, PF = [[-499.58, -6056.03], [-466.87, -6069.37]], PR = 22.2; // (the front's line; the glazed room from `PR` m along it)
const PBAR = [-502.6, -6060.2], ring8 = (r) => Array.from({ length: 9 }, (_, i) => [PBAR[0] + r * Math.cos((i + 0.5) * Math.PI / 4), PBAR[1] + r * Math.sin((i + 0.5) * Math.PI / 4)]);
const parsennhuette = {
  decks: [
    { y: PH, ring: [[-514.01, -6066.43], [-507.95, -6051.69], [-499.58, -6055.1], [-499.58, -6056.03], [-498.15, -6063.98], [-502.25, -6069.54], [-504.5, -6069]], foot: 1.9 },
    { y: PH, ring: [[-499.58, -6056.03], [-479.02, -6064.42], [-481.36, -6070.19], [-498.15, -6063.98]], foot: 4 }
  ],
  rails: [[[-504.9, -6070.1], [-514, -6066.4], PH, 'planks'], [[-514, -6066.4], [-511.7, -6060.8], PH, 'planks'], [[-510.6, -6058.1], [-507.95, -6051.7], PH, 'planks'], [[-507.95, -6051.7], [-499.6, -6055.2], PH, 'planks']],
  solids: [[PF[0], [-479.02, -6064.42], PH, PH + 1], ...ring8(2.5).slice(1).map((p, i) => [ring8(2.5)[i], p, PH, PH + 1.1])],
  draw(T, B) {
    const { box, win, door, upright, stones, table, parasol, counter, steps } = T, F = W(...PF), L = F.len, y = PH, yellow = [0.5, 0.34, 0.15], RUBBLE = [0.26, 0.24, 0.205];
    const ground = (s) => 641.5 - (s / L) * 4.3; // (the foot comes out of the slope towards the valley)
    const p2 = (s, o) => { const [x, , z] = at(F, s, o, 0); return [x, z]; };
    // the foot of rubble, under the glazed room three arches filled with boards, a ring of stones round each; one bay of boards beside it
    for (let s = 0; s < L - 0.1; s += L / 7) stones(F, s, s + L / 7, ground(s + L / 7) - 0.5, y - 0.1);
    stones(W(PF[1], [-469.45, -6075.42]), 0, 6.5, 636.8, y - 0.1);
    upright(F, L - 20.6, L - 15.6, 0.16, ground(L - 15.6) - 0.4, y - 0.35, y - 0.35, LOG_END); for (const s of [L - 20.9, L - 15.7]) box(F, s, s + 0.5, 0, 0.3, ground(s) - 0.9, y - 0.1, RUBBLE); box(F, L - 20.6, L - 15.5, 0.1, 0.26, y - 0.42, y - 0.1, HONEY);
    for (const m of [L - 12.5, L - 7.9, L - 3.1]) {
      const r = 1.7, foot = ground(m + r) - 0.4, spring = y - 0.85 - r, n = 10, e = (i) => m - r * Math.cos((Math.PI * i) / n), h = (i) => spring + r * Math.sin((Math.PI * i) / n);
      for (let i = 0; i < n; i++) { upright(F, e(i), e(i + 1), 0.13, foot, h(i), h(i + 1), GOLD); const g = (v, k) => at(F, m - (r + k) * Math.cos((Math.PI * v) / n), 0.16, spring + (r + k) * Math.sin((Math.PI * v) / n)); B.quad('trim', g(i, 0), g(i + 0.9, 0), g(i + 0.9, 0.4), g(i, 0.4), undefined, { colour: [[0.3, 0.27, 0.225], [0.24, 0.215, 0.18]][i % 2] }); }
      if (foot < spring) for (const s of [m - r - 0.4, m + r]) stones(F, s, s + 0.4, foot, spring, 0.15);
      box(F, m - 0.05, m + 0.05, 0.12, 0.18, foot, spring + r, HONEY); box(F, m - r, m + r, 0.12, 0.17, spring - 0.05, spring + 0.06, HONEY);
    }
    // the parapet: piers of stone with boards between them
    for (let s = 0; s < L - 0.5; s += L / 13) { box(F, s, s + 0.75, -0.35, 0.06, y - 0.15, y + 1, RUBBLE); box(F, s + 0.75, Math.min(L, s + L / 13), -0.16, -0.06, y - 0.05, y + 0.72, HONEY); }
    // the glazed room over the arches under its flat roof
    const back = -0.9, top = 645.55, G = W(p2(PR + 0.15, back), p2(L - 0.15, back)), w = G.len / 4;
    upright(G, 0, G.len, 0, y - 0.1, top, top, yellow);
    for (let i = 0; i < 4; i++) win(G, i * w + 0.3, (i + 1) * w - 0.3, y + 0.8, top - 0.4, { n: 3, frame: HONEY });
    for (let i = 0; i <= 4; i++) box(G, Math.max(0, i * w - 0.13), Math.min(G.len, i * w + 0.13), 0, 0.16, y, top, yellow);
    for (const [a, b] of [[[PR + 0.15, -6.2], [PR + 0.15, back]], [[L - 0.15, back], [L - 0.15, -6.4]]]) { const E = W(p2(...a), p2(...b)); upright(E, 0, E.len, 0, y - 0.1, top + 0.3, top + 0.3, yellow); win(E, 0.6, E.len - 0.6, y + 0.8, top - 0.4, { n: 4, frame: HONEY }); }
    { const P = (s, o) => at(F, s, o, 645.85 - (o + 0.2) * 0.07), R = [P(PR - 0.2, -0.2), P(L + 0.35, -0.2), P(L + 0.35, -7), P(PR - 0.2, -7)], U = R.map(([x, v, z]) => [x, v - 0.24, z]);
      B.quad('roof', ...R); B.quad('trim', U[3], U[2], U[1], U[0], undefined, { colour: LOG_END }); for (const [a, b] of [[0, 1], [1, 2], [3, 0]]) B.quad('trim', U[a], U[b], R[b], R[a], undefined, { colour: OLD }); }
    // the front behind the terrace, under the south roof's eaves: golden boards, windows and two doors
    const A = W([-498.15, -6063.98], [-481.36, -6070.19]), a = A.len / 9;
    upright(A, 0, A.len, 0.05, y - 0.1, 645.6, 645.45, yellow);
    for (let i = 0; i < 9; i++) { if (i === 1 || i === 5) door(A, i * a + 0.25, i * a + 1.65, y, y + 2.1, DARK); else win(A, i * a + 0.2, (i + 1) * a - 0.2, y + 0.75, y + 2.2, { n: 2, frame: HONEY }); box(A, Math.max(0, i * a - 0.09), i * a + 0.09, 0.05, 0.17, y, 645.45, HONEY); }
    { const E = W([-502.25, -6069.54], [-498.15, -6063.98]); upright(E, 0, E.len, 0.05, y - 0.1, 647.4, 645.6, yellow); win(E, 1.4, 4.4, y + 0.75, y + 2.1, { n: 2, frame: HONEY }); }
    // over the room's roof: the small gable's windows
    for (const [f, t, s0, s1, y0, y1] of [[[-484.12, -6069.13], [-477.24, -6071.77], 5.4, 6.9, 646.65, 647.4], [[-477.24, -6071.77], [-473.14, -6073.75], 1.2, 3.1, 646.7, 647.75], [[-473.14, -6073.75], [-468.77, -6075.73], 0.4, 1.6, 646.7, 647.45]]) win(W(f, t), s0, s1, y0, y1, { n: 2, frame: HONEY });
    // the high gable over the south roof, dark boards, two windows under its peak
    const DARKWOOD = [0.1, 0.066, 0.045], K0 = W([-500.52, -6075.36], [-489.53, -6079.85]), K1 = W([-489.53, -6079.85], [-479.48, -6084.47]);
    upright(K0, 0.2, K0.len, 0.05, 648.6, 648.9, 652.95, DARKWOOD); upright(K1, 0, K1.len - 0.2, 0.05, 648.6, 652.95, 649.5, DARKWOOD); win(K0, K0.len - 2, K0.len - 0.5, 650.4, 651.4, { frame: HONEY }); win(K1, 0.5, 2, 650.4, 651.4, { frame: HONEY });
    // two dormers on the south roof, boarded gables
    const plane = (x, z) => 646.3 - 0.267 * (z + 6067) - 0.11 * (x + 494.5), [ux, uz] = F.u, [nx, nz] = F.n;
    for (const [x, z] of [[-489.6, -6072.7], [-483.7, -6075.2]]) {
      const h = 2.1, r = 2.1, peak = 649.42, V = (s, o) => [x + ux * s + nx * o, z + uz * s + nz * o], D = W(V(-h, 0), V(h, 0)), e = (s) => plane(...V(s, 0)) - 0.15;
      upright(D, 0, h, 0, e(-h) - 0.3, e(-h), peak - 0.1, yellow); upright(D, h, 2 * h, 0, e(h) - 0.3, peak - 0.1, e(h), yellow); win(D, h - 0.55, h + 0.55, e(0) + 0.45, e(0) + 1.15, { frame: HONEY });
      for (const k of [-1, 1]) {
        const q = (s, o, lift) => { const [px, pz] = V(s, o); return [px, lift, pz]; }, t = -5.6, edge = h * k * (1 - 0.29 * 5.6 / r), c = [q(0, 0.4, peak), q(h * k * 1.12, 0.4, e(h * k) - 0.1), q(edge, t, plane(...V(edge, t)) - 0.05), q(0, t, peak)];
        B.quad('roof', ...(k > 0 ? [c[1], c[2], c[3], c[0]] : [c[0], c[3], c[2], c[1]])); const d = c.map(([X, Y, Z]) => [X, Y - 0.2, Z]); B.quad('trim', ...(k > 0 ? [d[0], d[1], c[1], c[0]] : [d[1], d[0], c[0], c[1]]), undefined, { colour: OLD });
      }
    }
    // the terrace: the umbrella bar, tables in two rows before the front and beside the bar
    counter(ring8(2.3), y, { front: [0.5, 0.06, 0.025], top: GOLD }); parasol(PBAR[0], PBAR[1], y, 2.5, [0.16, 0.27, 0.15], [0.21, 0.33, 0.19]);
    for (let i = 0; i < 6; i++) for (const o of [-1.9, -4.5]) { const [x, z] = p2(4.6 + i * 2.9, o); table(x, z, y, 0.39, o > -2 ? RED : null); }
    for (let i = 0; i < 2; i++) for (let k = 0; k < 4; k++) { const [x, z] = p2(-5.2 - i * 2.7, -1 - k * 2.6); if (!i || k < 2) table(x, z, y, 1.18, null); }
    steps([-511.7, -6060.8], [-510.6, -6058.1], [-0.92, 0.38], 641.6, y);
  }
};

// --- The Mungga Hütta ---------------------------------------------------------------------------------------------------------------------
const MH = 653.9;
const mungga = {
  decks: [{ y: MH, ring: [[-593.2, -5877.4], [-588.9, -5892.2], [-580.9, -5889.9], [-585.2, -5875.1]], foot: 3 }],
  rails: [[[-588.6, -5892.1], [-580.9, -5889.9], MH, 'planks'], [[-580.9, -5889.9], [-585.2, -5875.1], MH, 'planks'], [[-585.2, -5875.1], [-589, -5876.2], MH, 'planks']],
  solids: [],
  draw(T) {
    const { win, door, ends, table, parasol, flag, chair, steps, counter } = T, F = W([-593.89, -5877.72], [-589.66, -5891.84]), G = [0.15, 0.135, 0.12];
    // the long side to the terrace, weathered logs with red-brown windows
    band(T, F, 0.7, 6.1, 3, MH + 0.85, MH + 2.05, { frame: FRAME }); door(F, 6.7, 8.1, MH, MH + 2.05); band(T, F, 8.7, 14, 3, MH + 0.85, MH + 2.05, { frame: FRAME }); for (const s of [0.15, F.len - 0.15]) ends(F, s, 651.6, 657);
    { const E = W([-601.57, -5880.02], [-593.89, -5877.72]); win(E, 1.4, 3, 654.9, 656); win(E, 4.6, 6.2, 654.9, 656); ends(E, 0.15, 652, 658.8); ends(E, E.len - 0.15, 651.4, 657); } { const E = W([-589.66, -5891.84], [-597.34, -5894.14]); win(E, 1.6, 3.2, 654.9, 656); win(E, 5, 6.2, 654.9, 656); ends(E, 0.15, 651.6, 657); }
    for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) table(-590.1 + i * 1.02 + k * 2.9, -5879.4 - i * 3.3 + k * 0.84, MH, -1.29, null);
    counter([[-588.3, -5890.6], [-584.6, -5889.5]], MH, { front: G }); for (const [x, z] of [[-586.2, -5879.6], [-583.5, -5887.2]]) parasol(x, z, MH, 1.6, CLOTH, WHITE); flag(-585.5, -5875.7, MH, RED, 6);
    for (let i = 0; i < 5; i++) { const x = -579.2 - i * 0.62, z = -5887 + i * 2.5; chair(x, z, groundHeight(x, z), Math.PI / 2, i % 2 ? RED : CLOTH); } steps([-592.8, -5877.3], [-589, -5876.2], [0.29, 0.96], 652.9, MH);
  }
};

// (their names' boards hung in the air beside them; the Strelapass has its letters on the rail)
for (const id of ['n659497089', 'n662154289', 'w25771453', 'n364133284']) SHOP_EXCLUSIONS.add(id);

const SITES = { jatz, jatzmeder, wunderbar, gipfel, strelapass, clavadel, hubel, fux, parsennhuette, mungga };
for (const s of Object.values(SITES)) for (const d of s.decks) addLevelArea(d.ring.flat(), d.y);

/** What js/house-group.js calls for a house whose `hand` is one of `names` */
export const beizHand = (...names) => Object.fromEntries(names.map((n) => [n, (B, house, skin) => {
  const S = SITES[n], T = tools(B, skin);
  for (const d of S.decks) T.planks(d.ring, d.y, d.foot);
  for (const r of S.rails) if (r[3] !== 'red') T.rail(r);
  S.draw(T, B);
}]));
/** The walls one runs into there: the rails down over their terrace's front, bars, front rooms */
export const beizColliders = (...names) => names.flatMap((n) => {
  const S = SITES[n], foot = Math.max(1.4, ...S.decks.map((d) => d.foot));
  return [...S.rails.map(([a, b, y]) => thinWall(a, b, y - Math.min(foot, 3), y + 1)), ...S.solids.map((s) => thinWall(...s))];
});
export { SITES };
