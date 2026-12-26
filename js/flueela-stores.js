import { groundHeight } from './terrain.js';
import { wallFrame } from './spital-data.js';

// js/flueela-stores.js
// The five long stores of raw concrete in the lower Flüela valley (Flüelapassstrasse 2.2–2.6, js/oberhoefji-data.js), after
// the user's film from the Loipe (26 December 2026): the engine (js/house-group.js) draws their concrete walls and the
// flat roof, this what the film shows on the front to the Loipe: the upper storey standing out over a row of beam heads with the
// joints of its shuttering and a small opening in every bay, under it a pale steel gate and a grey door by turns, a loading
// ledge of concrete along them with a ladder at its end, and the board with the store's number. The far sides are guessed.
// Before the third store the timber wall of the snow store (the snow kept over the summer lies under sawdust beside it):
// 64 m of logs between steel posts right beside the Loipe, a short wall back at its east end, a mast with two floodlights
// at its west end; placed after swisstopo's aerial, its look after the film, its boards' words our own.
const C = {
  concrete: [0.27, 0.265, 0.25], beam: [0.31, 0.305, 0.29], joint: [0.17, 0.165, 0.155], hole: [0.035, 0.035, 0.035],
  gate: [0.44, 0.46, 0.46], door: [0.17, 0.18, 0.19], ledge: [0.33, 0.32, 0.3], steel: [0.2, 0.21, 0.22], board: [0.62, 0.62, 0.6]
};
export const STORE = { ledge: 0.7, ledgeOut: 1.25, out: 0.5, bay: 3.6, gate: 2.2, door: 0.95 };

/** The levels of a store's front: the ledge, the heads of its gates, the foot and the top of its upper storey (m a.s.l.) */
export function storeLevels(house) {
  const eave = house.parts[0].top;
  const ledge = house.floor + STORE.ledge, foot = ledge + (eave - ledge) * 0.5;
  return { ledge, head: foot - 0.32, foot, top: eave };
}

/** What stands on a store's front; `frame`: js/oberhoefji-data.js' wallOut */
export function buildStore(B, house, frame) {
  const F = frame(house, ...house.front), L = F.len, y = storeLevels(house);
  const box = (s0, s1, o0, o1, y0, y1, colour) => B.box('trim', F, s0, s1, o0, o1, y0, y1, colour);
  // the upper storey, standing out
  box(0, L, -0.05, STORE.out, y.foot, y.top - 0.02, C.concrete);
  const n = Math.max(3, Math.round((L - 0.6) / STORE.bay)), w = (L - 0.6) / n;
  for (let i = 0; i < n; i++) {
    const s = 0.3 + i * w;
    if (i) box(s - 0.02, s + 0.02, STORE.out, STORE.out + 0.012, y.foot, y.top, C.joint);
    box(s + w * 0.5 - 0.35, s + w * 0.5 + 0.35, STORE.out, STORE.out + 0.02, y.top - 0.95, y.top - 0.5, C.hole);
    box(s - 0.16, s + 0.16, 0, STORE.out + 0.22, y.foot - 0.34, y.foot, C.beam);
    // a gate and a door
    const g = s + 0.22;
    box(g, g + STORE.gate, 0, 0.05, y.ledge, y.head, C.gate);
    box(g + STORE.gate / 2 - 0.015, g + STORE.gate / 2 + 0.015, 0.05, 0.06, y.ledge, y.head, C.joint);
    if (g + STORE.gate + 0.12 + STORE.door < s + w) box(g + STORE.gate + 0.12, g + STORE.gate + 0.12 + STORE.door, 0, 0.06, y.ledge, y.head, C.door);
  }
  box(L - 0.46, L - 0.14, 0, STORE.out + 0.22, y.foot - 0.34, y.foot, C.beam);
  // the ledge on its piers, a ladder at its left end
  box(0, L, 0, STORE.ledgeOut, y.ledge - 0.22, y.ledge, C.ledge);
  for (let s = 0.6; s < L; s += w) box(s, s + 0.3, 0, STORE.ledgeOut - 0.15, house.base, y.ledge - 0.22, C.beam);
  for (const s of [0.35, 0.85]) box(s - 0.025, s + 0.025, STORE.ledgeOut, STORE.ledgeOut + 0.05, house.base, y.ledge + 0.75, C.steel);
  for (let k = 0; k < 3; k++) box(0.35, 0.85, STORE.ledgeOut + 0.01, STORE.ledgeOut + 0.04, y.ledge - 0.5 + k * 0.28, y.ledge - 0.46 + k * 0.28, C.steel);
  // its board
  const h = Math.min(1.9, y.top - y.foot - 0.5), b0 = 0.55, b1 = b0 + h * 0.8, at = y.foot + 0.25;
  box(b0, b1, STORE.out, STORE.out + 0.04, at, at + h, C.board);
  if (house.lager === 3) snowWall(B);
  if (B.decals && B.atlas?.[`lager${house.lager}`]) B.decal(F, b0, b1, STORE.out + 0.055, at, at + h, `lager${house.lager}`);
}

export const SNOW_WALL = { a: [2861.5, -1429.3], b: [2925.1, -1428.6], c: [2925.1, -1439.6], high: 2.7, thick: 0.3 };
const LOG = [[0.1, 0.082, 0.066], [0.125, 0.1, 0.08], [0.085, 0.07, 0.058]], POST = [0.13, 0.135, 0.14];

/** The wall of the snow store: its two stretches, the boards on the long one, the mast */
function snowWall(B) {
  const { a, b, c, high, thick } = SNOW_WALL, PANEL = 3.2;
  for (const [p, q] of [[a, b], [b, c]]) {
    const F = wallFrame(p, q), n = Math.round(F.len / PANEL), w = F.len / n; // (its face away from the store)
    const at = (s) => groundHeight(F.a[0] + F.u[0] * s, F.a[1] + F.u[1] * s);
    for (let i = 0; i <= n; i++) { const g = at(i * w); B.box('trim', F, i * w - 0.07, i * w + 0.07, -thick - 0.05, 0.07, g - 0.5, g + high + 0.08, POST); }
    for (let i = 0; i < n; i++) {
      const g = Math.min(at(i * w), at((i + 1) * w)), rows = 6, h = (high + 0.3) / rows;
      for (let k = 0; k < rows; k++) B.box('trim', F, i * w, (i + 1) * w, -thick, k % 2 ? 0 : -0.03, g - 0.3 + k * h, g - 0.3 + (k + 1) * h, LOG[(i * 2 + k) % 3]);
    }
    if (p !== a) continue;
    for (const [s, key] of [[9.6, 'wall1'], [22.4, 'wall2'], [38.4, 'wall1'], [51.2, 'wall2']]) {
      const g = at(s + 1.4) + 1;
      B.box('trim', F, s, s + 2.6, 0, 0.04, g, g + 1.3, C.board);
      if (B.decals && B.atlas?.[key]) B.decal(F, s, s + 2.6, 0.055, g, g + 1.3, key);
    }
    const g = at(0);
    B.box('trim', F, -0.75, -0.6, -0.2, -0.05, g - 0.5, g + 8.5, POST);
    B.box('trim', F, -1.2, -0.15, -0.17, -0.08, g + 8.3, g + 8.42, POST);
    for (const s of [-1.2, -0.55]) B.box('trim', F, s, s + 0.4, -0.05, 0.12, g + 8.0, g + 8.35, C.gate);
  }
}

/** The colliders of the snow store's wall (js/house-group.js: `barriers`) */
export function snowWallColliders() {
  const { a, b, c, high, thick } = SNOW_WALL;
  return [[a, b], [b, c]].map(([p, q]) => {
    const F = wallFrame(p, q), cx = (p[0] + q[0]) / 2 - F.n[0] * thick / 2, cz = (p[1] + q[1]) / 2 - F.n[1] * thick / 2, hx = F.len / 2, hz = thick / 2 + 0.05, [cs, s] = F.u;
    const ex = Math.abs(cs) * hx + Math.abs(s) * hz, ez = Math.abs(s) * hx + Math.abs(cs) * hz, y0 = Math.min(groundHeight(...p), groundHeight(...q)) - 0.5, y1 = Math.max(groundHeight(...p), groundHeight(...q)) + high;
    return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn: -s } };
  });
}

/** The stores' boards: white, the number, a snowflake over a fir */
export function paintStoreBoards({ g, cell }) {
  for (let k = 1; k <= 5; k++) cell(`lager${k}`, (w, h) => {
    g.fillStyle = '#e9ebea'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#23282b'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${Math.round(h * 0.17)}px Arial, Helvetica, sans-serif`;
    g.fillText(`Lager ${k}`, w / 2, h * 0.15);
    g.strokeStyle = '#3c464b'; g.lineWidth = Math.max(2, h * 0.028);
    const cx = w / 2, cy = h * 0.58, r = h * 0.28;
    for (let a = 0; a < 6; a++) {
      const c = Math.cos((a * Math.PI) / 3 + Math.PI / 6), s = Math.sin((a * Math.PI) / 3 + Math.PI / 6);
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + c * r, cy + s * r);
      for (const e of [1, -1]) { g.moveTo(cx + c * r * 0.6, cy + s * r * 0.6); g.lineTo(cx + c * r * 0.88 - s * r * 0.2 * e, cy + s * r * 0.88 + c * r * 0.2 * e); }
      g.stroke();
    }
  });
  for (const [key, back, text] of [['wall1', '#e9ebea', 'LANGLAUF DAVOS'], ['wall2', '#20262b', 'FLÜELATAL']]) cell(key, (w, h) => {
    g.fillStyle = back; g.fillRect(0, 0, w, h);
    g.fillStyle = key === 'wall1' ? '#1f4f86' : '#f0f0ec'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${Math.round(h * 0.24)}px Arial, Helvetica, sans-serif`;
    g.fillText(text, w / 2, h / 2, w * 0.9);
  });
}
