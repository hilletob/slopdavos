import { addLevelArea, groundHeight } from './terrain.js';
import { wallFrame } from './spital-data.js';
import { BLACK, BOARD, DARK, FASCIA, FRAME, LOG_END, OLD, RAIL, RED, STEEL, TABLE, TEAL, WHITE, at, thinWall, tools } from './beiz-kit.js';

// js/gueggel.js
// The Châlet Güggel below the Jakobshorn's top and the Güggelbahn's valley station beside it, piece by piece after the
// restaurant's own pictures from the air (looked at on 26 December 2026) and swisstopo's aerial picture, heights off the
// surface model: what stands on the walls and round them, over the engine's houses (js/house-group.js, `hand` with `extra`).
// The restaurant: logs over a white foot, a log dormer, low cross gables, its sun terraces of larch on three levels with
// tables, red parasols, the round bar and two flags. The station: a white house under a steep lean-to roof on a foot of field stones, the
// landing with its rail and the stairs down from it. Guessed: the north and east walls of both, which no picture shows.

/** The station's walls (x from the west wall to the east, z from the north to the south) and its roof's top along z */
export const STATION = { x0: 1596.2, x1: 1602.3, z0: 2828.9, z1: 2842.1, roof: (z) => 922.25 - 0.423 * (z - 2829.25) };
/** The landing before it: its level, its outline, the stairs from its south end down to the snow */
export const LANDING = { y: 914.12, x0: 1593.2, x1: 1596.2, z0: 2828, z1: 2837.2, stairs: { x0: 1594.3, z1: 2842.2 } };
/** The restaurant's terraces: the upper one before the middle, the one before the west house, the lower one */
export const DECKS = [
  { y: 911.74, ring: [[1573.6, 2818], [1597.6, 2818], [1597.6, 2829.6], [1593.2, 2829.6], [1593.2, 2833.4], [1580, 2833.4], [1573.6, 2829.4]] },
  { y: 910.76, ring: [[1561.6, 2818], [1573.6, 2818], [1573.6, 2829.4], [1570.4, 2830.6], [1561.9, 2830.6]] },
  { y: 910.98, ring: [[1573.6, 2829.4], [1580, 2833.4], [1587.6, 2833.4], [1587.6, 2849.1], [1577.6, 2848], [1570.4, 2830.6]] }
];
const stairY = (z) => { const S = LANDING.stairs, f = Math.max(0, Math.min(1, (z - LANDING.z1) / (S.z1 - LANDING.z1))); return LANDING.y + (groundHeight(1595.2, S.z1) - LANDING.y) * f; };
// (steps between the levels: [x0, z0, x1, z1] a line across them, the higher deck's side first, their height)
const STEPS = [{ a: [1573.6, 2824], b: [1573.6, 2827], out: [-1, 0], y0: 910.76, y1: 911.74 }, { a: [1577.4, 2831.8], b: [1579.6, 2833.15], out: [-0.52, 0.85], y0: 910.98, y1: 911.74 }];

for (const d of DECKS) addLevelArea(d.ring.flat(), d.y);
addLevelArea([LANDING.x0, LANDING.z0, LANDING.x1, LANDING.z0, LANDING.x1, LANDING.z1, LANDING.x0, LANDING.z1], LANDING.y);
addLevelArea([LANDING.stairs.x0, LANDING.z1, LANDING.x1, LANDING.z1, LANDING.x1, LANDING.stairs.z1, LANDING.stairs.x0, LANDING.stairs.z1], (x, z) => stairY(z));

// The rails: [from, to, level, kind]; 'planks' a rail of lying planks, 'wall' a closed parapet, 'poster' one hung with banners
const RAILS = [
  [[1580, 2833.4], [1593.2, 2833.4], 911.74, 'planks'], [[1573.6, 2829.4], [1577.2, 2831.65], 911.74, 'planks'], [[1573.6, 2821.6], [1573.6, 2823.8], 911.74, 'planks'], [[1573.6, 2827.2], [1573.6, 2829.4], 911.74, 'planks'],
  [[1561.6, 2820.6], [1561.9, 2830.6], 910.76, 'wall'], [[1561.9, 2830.6], [1566.6, 2830.6], 910.76, 'wall'],
  [[1587.6, 2833.4], [1587.6, 2849.1], 910.98, 'wall'], [[1570.6, 2831.2], [1577.2, 2847], 910.98, 'planks'],
  [[1593.2, 2828], [1593.2, 2837.2], 914.12, 'poster'], [[1593.2, 2828], [1594.1, 2828], 914.12, 'planks'], [[1593.2, 2837.2], [1594.3, 2837.2], 914.12, 'planks']
];

/** What stops one: the rails (thin boxes, js/buildings.js), the landing's front, the stairs' side */
export function gueggelColliders() {
  const L = LANDING, S = L.stairs;
  return [...RAILS.map(([a, b, y]) => thinWall(a, b, y > 913 ? 911 : y - 1.4, y + 1)), thinWall([S.x0, L.z1], [S.x0, S.z1], 910.5, 913.4)];
}

/** The Châlet Güggel */
export function drawGueggel(B, house, skin, frame) {
  const T = tools(B, skin), { box, logs, upright, win, door, ends } = T, on = (a, b) => frame(house, a, b);
  // the west house: its log gable over the white foot, the cellar's door, the long front under the eaves
  { const F = on([1559.52, 2807.93], [1560.78, 2820.39]), L = F.len;
    box(F, 0, L, 0, 0.12, 911.05, 911.25, OLD); door(F, 7.6, 9, 908.2, 910.4); win(F, 2.6, 3.9, 912, 913.1); win(F, 8.4, 9.7, 912, 913.1); win(F, L / 2 - 0.6, L / 2 + 0.6, 914.4, 915.3); ends(F, 0.15, 911.3, 912.7); ends(F, L - 0.15, 911.3, 912.8); }
  { const F = on([1560.78, 2820.39], [1573.11, 2819.14]);
    win(F, 0.7, 2.7, 911.75, 912.9, { n: 3 }); win(F, 3.4, 5.4, 911.75, 912.9, { n: 3 }); door(F, 6, 7, 910.76, 912.85); win(F, 7.7, 9.3, 911.75, 912.9); door(F, 10.2, 11.2, 910.76, 912.85, DARK); ends(F, 0.15, 911, 912.8);
    for (const s of [2.9, 5.6, 9.7]) box(F, s, s + 0.2, 0.45, 0.65, 910.7, 912.95, LOG_END);
    // the log dormer flush with the front: its window to the terrace, a little gable, its roof back into the house's
    const s0 = 8, s1 = 12, m = 10, o = 0.35, foot = 913.1, eave = 915.1, peak = 916.45, w = 2.55;
    logs(F, s0, m, o, foot, eave, peak - 0.1); logs(F, m, s1, o, foot, peak - 0.1, eave); win(F, 9.1, 10.9, 913.75, 915.2, { n: 3, o });
    for (const [p, q] of [[at(F, s0, -5, 0), at(F, s0, o, 0)], [at(F, s1, o, 0), at(F, s1, -5, 0)]]) logs(wallFrame([p[0], p[2]], [q[0], q[2]]), 0, 5 + o, 0, foot, eave, eave);
    ends(F, s0, 0, 0);
    for (const e of [-1, 1]) {
      const R = [at(F, m, o + 0.6, peak), at(F, m, -5.6, peak), at(F, m + e * w, -5.6, eave - 0.25), at(F, m + e * w, o + 0.6, eave - 0.25)], D = R.map(([x, y, z]) => [x, y - 0.2, z]), q = (v) => (e > 0 ? v : [v[0], v[3], v[2], v[1]]);
      B.quad('roof', ...q([R[0], R[3], R[2], R[1]])); B.quad('trim', ...q([D[0], D[1], D[2], D[3]]), undefined, { colour: LOG_END });
      B.quad('trim', ...q([D[0], D[3], R[3], R[0]]), undefined, { colour: FRAME }); B.quad('trim', ...q([D[3], D[2], R[2], R[3]]), undefined, { colour: FASCIA });
    } }
  // (small windows to the slope behind: a guess)
  { const F = on([1572.83, 2806.59], [1559.52, 2807.93]); for (const s of [3.4, 8.8, 11]) win(F, s, s + 1, 911.35, 912.15); }
  // the flat link: a white wall under old boards; the two low cross gables, the front between them
  { const F = on([1572.24, 2820.53], [1578.95, 2821]); T.render(F, 0.9, 4.4, 0.03, 911.7, 913.9); upright(F, 0.9, 4.6, 0.05, 913.9, 915.05, 915.05); door(F, 2.6, 3.8, 911.74, 913.75, [0.5, 0.52, 0.52]); win(F, 1.2, 2.2, 912.6, 913.6); }
  { const F = on([1576.9, 2822.73], [1580.88, 2822.85]); win(F, 1.4, 2.5, 912.6, 913.7); for (const s of [0.1, F.len - 0.1]) ends(F, s, 911.9, 914.4); }
  { const F = on([1581, 2819.14], [1590.97, 2819.44]); win(F, 0.8, 2.5, 912.5, 913.6); door(F, 3.3, 4.5, 911.74, 913.75); win(F, 5.2, 6.9, 912.5, 913.6); win(F, 7.6, 9.2, 912.5, 913.6); for (const s of [2.9, 7.2]) box(F, s, s + 0.2, 0.5, 0.7, 911.7, 914.3, LOG_END); }
  { const F = on([1590.8, 2822.39], [1593.37, 2822.55]); upright(F, 0, F.len, 0.02, 911.7, 914.4, 914.4); win(F, 0.7, 1.9, 912.6, 913.7); }
  { const F = on([1593.55, 2819.59], [1597.66, 2818.28]); win(F, 1.2, 2.8, 912.6, 913.6); }
  // the upper house behind: a row of small windows under its eaves, upright boards and a white shutter in its gable
  { const F = on([1578.56, 2813.92], [1589.31, 2814.54]); for (let i = 0; i < 6; i++) win(F, 0.8 + i * 1.65, 1.9 + i * 1.65, 916.95, 917.55, { n: 1 }); }
  { const F = on([1578.95, 2807.21], [1578.56, 2813.92]), L = F.len; upright(F, 0, L / 2, 0.02, 915, 917.9, 919.1); upright(F, L / 2, L, 0.02, 915, 919.1, 917.9); box(F, L - 1.9, L - 0.8, 0.02, 0.06, 915.6, 916.9, WHITE); }
  // the stove pipes
  for (const [x, z, y0, y1] of [[1573.6, 2814.2, 915, 918.2], [1577.4, 2816.4, 915, 918.6], [1590.6, 2812.3, 916, 919.6]]) { const F = wallFrame([x - 0.17, z], [x + 0.17, z]); box(F, 0, 0.34, -0.17, 0.17, y0, y1, BLACK); box(F, -0.07, 0.41, -0.24, 0.24, y1, y1 + 0.07, BLACK); }
  terraces(T);
}

function terraces({ box, planks, rail, steps, table, parasol, flag, stools }) {
  for (const d of DECKS) planks(d.ring, d.y);
  for (const r of RAILS) if (r[2] < 913) rail(r);
  for (const { a, b, out, y0, y1 } of STEPS) steps(a, b, out, y0, y1);
  const [up, west, low] = DECKS.map((d) => d.y);
  for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) if (!(i === 0 && k === 2)) table(1579.2 + i * 2.9, 2824.6 + k * 2.6, up, Math.PI / 2, (i + k) % 4 === 1 ? RED : null);
  for (let i = 0; i < 4; i++) table(1562.9 + i * 2.35, 2822, west, 0, [0.5, 0.36, 0.38]);
  for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) if (i || k < 2) table(1578.6 + i * 3.1, 2836.6 + k * 2.9, low, 0, k === 0 ? RED : null);
  // the bar on the west terrace: a ring of eight counters round the tap
  { const c = [1568.3, 2826.6], N = 8, P = (i, r) => [c[0] + Math.cos((i * 2 * Math.PI) / N) * r, c[1] + Math.sin((i * 2 * Math.PI) / N) * r];
    for (let i = 0; i < N; i++) if (i !== 6) { const a = P(i, 1.9), b = P(i + 1, 1.9), F0 = wallFrame(a, b), F = F0.n[0] * (a[0] - c[0]) + F0.n[1] * (a[1] - c[1]) > 0 ? F0 : wallFrame(b, a); box(F, 0, F.len, -0.12, 0, west, west + 1.05, OLD); box(F, -0.1, F.len + 0.1, -0.5, 0.18, west + 1.05, west + 1.12, TABLE); }
    stools(Array.from({ length: N }, (_, i) => P(i + 0.5, 2.55)), west);
    box(wallFrame([c[0] - 0.5, c[1]], [c[0] + 0.5, c[1]]), 0, 1, -0.4, 0.4, west, west + 1.2, [0.4, 0.4, 0.4]); }
  for (const [x, z, y] of [[1580.6, 2823.4, up], [1589.4, 2826, up], [1580.2, 2838, low], [1584.8, 2841, low]]) parasol(x, z, y);
  flag(1566.8, 2830.2, west, WHITE); flag(1583.2, 2833.2, up, [0.05, 0.16, 0.42]);
}

/** The Güggelbahn's valley station */
export function drawStation(B, house, skin, frame) {
  const T = tools(B, skin), { box, face, stones, rail, upright, planks } = T, S = STATION, L = LANDING;
  const west = frame(house, [S.x0, S.z0], [S.x0, S.z1]), south = frame(house, [S.x0, S.z1], [S.x1, S.z1]), W = S.z1 - S.z0, under = (s) => S.roof(S.z0 + s) - 0.45;
  // the foot of field stones: low along the west wall, up to the roof at the south corner, round it to both ends of the south wall
  stones(west, 7.6, W, 909.9, 913.5, 0.03); stones(west, W - 2.6, W, 913.5, 916.5, 0.03, (s) => Math.min(under(s), 913.65 + (s - (W - 2.6)) * 1.3));
  const wide = S.x1 - S.x0; stones(south, 0, 0.75, 910, 916.2, 0.03); stones(south, wide - 0.75, wide, 910, 916.2, 0.03); box(south, 0.75, wide - 0.75, 0, 0.05, 913.05, 915.35, FASCIA);
  face(south, 'glass', 0.9, wide - 2.5, 0.07, 913.2, 915.2, 915.2); face(south, 'trim', wide - 2.4, wide - 0.9, 0.07, 913.2, 915.2, 915.2, { colour: TEAL });
  // (windows to the slope and to the north: a guess)
  { const F = frame(house, [S.x1, S.z0], [S.x1, S.z1]); for (const s of [1.6, 6, 8.2]) T.win(F, s, s + 1.1, 914.9, 915.8, { frame: FASCIA }); }
  { const F = frame(house, [S.x0, S.z0], [S.x1, S.z0]); for (const s of [1.4, 3.5]) T.win(F, s, s + 1.3, 915, 916.4, { frame: FASCIA }); }
  // the way in from the landing: dark, light behind it, between two pillars of the same stones
  face(west, 'trim', 1.5, 5.2, 0.02, L.y, L.y + 2.7, L.y + 2.7, { colour: DARK }); face(west, 'glass', 2.1, 4.6, 0.035, L.y + 1, L.y + 2.4, L.y + 2.4);
  for (const s of [0.75, 5.2]) {
    const y1 = L.y + 2.95; stones(west, s, s + 0.8, L.y - 0.1, y1, 0.5);
    for (const [a, b] of [[at(west, s, 0, 0), at(west, s, 0.5, 0)], [at(west, s + 0.8, 0.5, 0), at(west, s + 0.8, 0, 0)]]) stones(wallFrame([a[0], a[2]], [b[0], b[2]]), 0, 0.5, L.y - 0.1, y1, 0);
    box(west, s - 0.05, s + 0.85, 0, 0.56, y1, y1 + 0.1, FASCIA);
  }
  box(west, 0.75, 6, 0, 0.3, L.y + 3.05, L.y + 3.25, FASCIA);
  // the purlins' heads under the roof's edge, the boards with the lift's hours and the piste map beside the way in
  for (const s of [0.6, 3.9, 7.2, 10.5]) box(west, s, s + 0.24, 0, 0.38, under(s) - 0.02, under(s) + 0.24, FASCIA);
  box(west, 8.2, 9.3, 0.02, 0.08, 914.6, 915.25, BLACK); box(west, 9.35, 10.4, 0.02, 0.08, 914.5, 915.25, RED); box(west, 6.6, 8, 0.1, 0.55, L.y + 0.4, L.y + 0.46, TABLE);
  // the landing on its boards, the rail hung with banners, the stairs down along the wall
  planks([[L.x0, L.z0], [L.x1, L.z0], [L.x1, L.z1], [L.x0, L.z1]], L.y, 3);
  for (const r of RAILS) if (r[2] > 913) rail(r);
  { const F = frame({ parts: [] }, [L.x0, L.z0], [L.x0, L.z1]), G = F.n[0] < 0 ? F : wallFrame([L.x0, L.z0], [L.x0, L.z1]).n[0] < 0 ? wallFrame([L.x0, L.z0], [L.x0, L.z1]) : wallFrame([L.x0, L.z1], [L.x0, L.z0]);
    for (const [s0, s1, c] of [[1.4, 3.6, RED], [3.9, 6.1, RED], [6.4, 8.8, TEAL]]) { box(G, s0, s1, 0.08, 0.1, L.y + 0.12, L.y + 0.92, c); box(G, s0 + 0.15, s0 + 0.75, 0.1, 0.11, L.y + 0.3, L.y + 0.75, WHITE); } }
  const N = 14, dz = (L.stairs.z1 - L.z1) / N, foot = stairY(L.stairs.z1), rise = (L.y - foot) / N, x0 = L.stairs.x0, side = wallFrame([x0, 0], [L.x1, 0]);
  for (let i = 0; i < N; i++) { const z = L.z1 + (i + 0.5) * dz, y = L.y - (i + 1) * rise, F = { ...side, a: [x0, z] }; box(F, 0.05, L.x1 - x0, -dz / 2 - 0.02, dz / 2, y - 0.07, y, i % 2 ? BOARD : RAIL); }
  const E = wallFrame([x0, L.z1], [x0, L.stairs.z1]), P = (s, y) => at(E, s, 0, y), run = E.len, slope = (s, h) => L.y - ((L.y - foot) * s) / run + h;
  for (const h of [-0.32, 0.35, 0.68, 0.98]) { const a = [P(0, slope(0, h)), P(run, slope(run, h)), P(run, slope(run, h + 0.15)), P(0, slope(0, h + 0.15))]; B.quad('trim', ...a, undefined, { colour: RAIL }); B.quad('trim', a[1], a[0], a[3], a[2], undefined, { colour: RAIL }); }
  for (const s of [0.05, run / 3, (2 * run) / 3, run - 0.05]) box(E, s - 0.05, s + 0.05, -0.05, 0.05, slope(s, -0.6), slope(s, 1.1), OLD);
  // the ropes' saddle before the north wall for the one cabin: its beam out of the wall on a post at the landing's corner
  { const y = 920.2, F = wallFrame([1594, 2828.3], [1598.4, 2828.3]);
    box(F, 0, F.len, -0.2, 0.2, y - 0.75, y - 0.3, STEEL); box(F, 0, 0.3, -0.15, 0.15, L.y, y - 0.75, STEEL); box(wallFrame([1597.6, 2828.75], [1598, 2828.75]), 0, 0.4, -0.45, 0.2, y - 0.75, y - 0.3, STEEL);
    for (const o of [-0.35, 0.35]) box(wallFrame([1595.2 + o, 2826], [1595.2 + o, 2828.95]), 0, 2.95, -0.07, 0.07, y - 0.3, y - 0.06, STEEL); }
  // the small box at its south-east corner
  { const F = wallFrame([1599, 2843.9], [1601.4, 2843.9]); box(F, 0, F.len, -0.9, 0.9, 910.5, 913.2, [0.36, 0.38, 0.4]); }
  upright(wallFrame([L.x1, L.z0], [L.x0, L.z0]), 0, 3, 0.01, L.y - 3, L.y, L.y, OLD);
}
