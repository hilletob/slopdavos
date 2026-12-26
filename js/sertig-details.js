import { flatRoof } from './building-kit.js';
import { groundHeight } from './terrain.js';
import { onWall, outwardRing, pointInRing, wallFrame } from './spital-data.js';
import { at, barrier, beam, boards, casement, dryWall, grille, pane, panelledLeaf, piece } from './house-details.js';

// The houses of the Sertig valley built piece by piece after photographs: the Walserhuus in Sand (js/sertig-doerfli-data.js),
// the church of Sertig Dörfli (js/sertigerstrasse-data.js), and what the Restaurant Bergführer has besides the walls the
// engine draws (js/house-group.js `hand`). Their outlines, roofs and the pictures they were built after stand in the data
// modules; everything here goes into the quarters' own meshes.

const T = {
  white: [0.6, 0.6, 0.575], log: [0.25, 0.125, 0.055], darkLog: [0.13, 0.068, 0.036], larch: [0.34, 0.18, 0.075], shutter: [0.42, 0.24, 0.1],
  grey: [0.33, 0.3, 0.26], sgraffito: [0.4, 0.37, 0.32], dark: [0.03, 0.028, 0.026], timber: [0.14, 0.072, 0.038], stone: [0.27, 0.265, 0.245],
  metal: [0.2, 0.21, 0.22], steel: [0.42, 0.43, 0.44], soffit: [0.2, 0.11, 0.05], sash: [0.3, 0.16, 0.07], flowers: [0.4, 0.03, 0.05], gold: [0.5, 0.33, 0.06]
};
const oval = 0.35;
/** The wall of a ring whose outside looks towards (x, z) */
const facing = (ring, x, z) => {
  const R = outwardRing(ring);
  return R.map((a, i) => wallFrame(a, R[(i + 1) % R.length])).sort((p, q) => (q.n[0] * x + q.n[1] * z) - (p.n[0] * x + p.n[1] * z))[0];
};
/** A piece of wall of the walls' material between s0 and s1, `o` out: its foot y0, its top `y1` (or [left, right]) */
const wall = (B, F, s0, s1, y0, y1, uv, colour, o = 0) => {
  const [l, r] = Array.isArray(y1) ? y1 : [y1, y1];
  B.quad('walls', at(F, s0, o, y0), at(F, s1, o, y0), at(F, s1, o, r), at(F, s0, o, l), uv([s0, s1], [y0, y0, r, l]), { colour });
};
// The chain of triangles scratched into the render down a corner (sgraffito), between s0 and s1
function chain(B, F, s0, s1, y0, y1, o = 0.015) {
  const n = Math.max(1, Math.round((y1 - y0) / 0.46)), h = (y1 - y0) / n, m = (s0 + s1) / 2, c = { colour: T.sgraffito };
  for (let i = 0; i < n; i++) {
    const a = y0 + h * i + 0.03, b = y0 + h * (i + 1) - 0.03, y = (a + b) / 2;
    B.tri('trim', at(F, s0, o, a), at(F, s1, o, a), at(F, m, o, y), undefined, c);
    B.tri('trim', at(F, m, o, y), at(F, s1, o, b), at(F, s0, o, b), undefined, c);
  }
}

// --- The Walserhuus --------------------------------------------------------------------------------------------------------
/** The names on the Walserhuus's north front and on the Bergführer's board (the desktop only): the canvas atlas of the quarter */
export const WALSER_ATLAS = {
  cells: { walserhuus: [0, 0, 512, 256], bergfuehrer: [0, 260, 340, 124] }, size: [512, 384], lazy: true,
  paint({ g, cell }) {
    cell('bergfuehrer', (w, h) => {
      g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#6d4a26'; g.lineWidth = 5; g.strokeRect(3, 3, w - 6, h - 6);
      g.fillStyle = '#5a3418'; g.textBaseline = 'middle'; g.textAlign = 'center';
      g.font = "700 44px Georgia, 'Times New Roman', serif"; g.fillText('Gasthaus', w * 0.55, h * 0.3); g.fillText('Bergführer', w * 0.52, h * 0.74);
      g.font = "600 20px Georgia, 'Times New Roman', serif"; g.fillText('zum', w * 0.89, h * 0.44);
    });
    cell('walserhuus', (w, h) => {
      g.fillStyle = '#8f8378'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const line = (text, y, size, gap) => {
        g.font = `600 ${size}px Georgia, 'Times New Roman', serif`;
        const list = [...text], ws = list.map((c) => g.measureText(c).width + gap);
        let x = (w - ws.reduce((a, b) => a + b, 0)) / 2;
        list.forEach((c, i) => { g.fillText(c, x + ws[i] / 2, y); x += ws[i]; });
      };
      line('WALSERHUUS', h * 0.2, 58, 2);
      line('HOTEL', h * 0.53, 48, 4);
      line('RESTAURANT', h * 0.84, 50, 2);
      // (a star of six petals each side of the middle line)
      for (const x of [w * 0.2, w * 0.8]) for (let k = 0; k < 6; k++) { g.save(); g.translate(x, h * 0.52); g.rotate((k * Math.PI) / 3); g.beginPath(); g.ellipse(0, -13, 5, 12, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
    });
  }
};

/**
 * The hotel in Sand: two halves under two saddle roofs, the eastern one a step higher and white, the western one of logs
 * between white corners; a white ground floor reaching out on both long sides with terraces on it, the porch with its arch on
 * the north, arches to the garden on the south; the log hut by the garden's gate.
 */
export function buildWalserhuus(B, house, skin) {
  const W = house.walser, { floors: Y } = W, at0 = W.at, base = house.base;
  const [west, east] = house.roofs, top = (R, x, z) => W.roofAt(R, x, z) - 0.14;
  const mid = W.step, side = (c0, t0, t1) => wallFrame(at0(t0, c0), at0(t1, c0));
  const N = side(W.c0, W.t1, W.t0), S = side(W.c1, W.t0, W.t1), L = N.len; // (north seen from the north: east on the left)
  const G = wallFrame(at0(W.t0, W.c0), at0(W.t0, W.c1)), E = wallFrame(at0(W.t1, W.c1), at0(W.t1, W.c0));
  const sN = W.t1 - mid, sS = mid - W.t0; // (where the two halves meet on the long walls)
  const eave = (F, s, R) => top(R, ...onWall(F, s, 0));

  // --- The long walls: white from the ground to the eaves, the western half's logs over the ground floor
  const eaves = (F, s0, s1, R, uv, colour, y0, o) => wall(B, F, s0, s1, y0, [eave(F, s0, R), eave(F, s1, R)], uv, colour, o);
  eaves(N, 0, sN, east, skin.render, T.white, base); eaves(N, sN, L, west, skin.render, T.white, base);
  eaves(N, sN + 0.05, L - 1.7, west, skin.logs, T.log, Y.first, 0.08);
  eaves(S, 0, sS, west, skin.render, T.white, base); eaves(S, sS, L, east, skin.render, T.white, base);
  eaves(S, 1.6, sS - 0.05, west, skin.logs, T.log, Y.first, 0.08);
  // --- The gables: white corners, dark logs between them from the first floor to the ridge on the west; the east one white
  // but for the boards in its gable (guessed: every photograph has it edge on)
  for (const [F, R] of [[G, west], [E, east]]) {
    const y = (s) => top(R, ...onWall(F, s, 0));
    let ridge = F.len / 2;
    for (let s = 0; s < F.len; s += 0.05) if (y(s) > y(ridge)) ridge = s;
    for (const [a, b] of [[0, ridge], [ridge, F.len]]) wall(B, F, a, b, base, [y(a), y(b)], skin.render, T.white);
    const a = 1.5, b = F.len - 1.5, y0 = F === G ? Y.first - 0.15 : Y.second;
    for (const [p, q] of [[a, ridge], [ridge, b]]) wall(B, F, p, q, y0, [y(p) - 0.02, y(q) - 0.02], skin.logs, T.darkLog, 0.08);
    // (the purlins' heads under the verge)
    for (const s of [0.5, F.len * 0.26, ridge, F.len * 0.74, F.len - 0.5]) piece(B, F, s - 0.12, s + 0.12, 0, 1.15, y(s) - 0.36, y(s) - 0.06, T.larch, 'fetu');
    const three = [F.len * 0.25, F.len * 0.5, F.len * 0.75], win = { sash: T.sash, casing: T.larch, rim: 0.09, shutters: T.shutter, leaves: 2 };
    if (F === G) for (const s of three) casement(B, shift(F), { ...win, s, w: 0.72, y0: Y.first + 0.75, y1: Y.first + 1.75, shutters: s === three[1] ? null : T.shutter });
    for (const s of three) casement(B, shift(F), { ...win, s, w: 0.8, y0: Y.second + 0.75, y1: Y.second + 1.75 });
    casement(B, shift(F), { ...win, s: ridge, w: 0.7, y0: Y.second + 3.0, y1: Y.second + 3.85 });
  }

  // --- The north front: windows in larch with their shutters and flower boxes, the small ones in their deep reveals between
  const big = { sash: T.sash, casing: T.larch, rim: 0.08, leaves: 2, shutters: T.shutter, flowers: T.flowers };
  for (const s of [2.0, 7.9]) casement(B, N, { ...big, s, w: 1.7, y0: Y.second + 0.75, y1: Y.second + 1.85 });
  casement(B, N, { ...big, s: 11.35, w: 1.4, y0: Y.second + 1.5, y1: Y.second + 2.55, shutterWidth: 0.5 });
  casement(B, N, { ...big, s: 2.25, w: 1.7, y0: Y.first + 0.6, y1: Y.first + 1.65, shutters: T.grey });
  casement(B, N, { ...big, s: 8.7, w: 1.7, y0: Y.first + 0.6, y1: Y.first + 1.65, shutters: T.grey });
  for (const [s, y] of [[4.6, Y.second + 0.95], [4.6, Y.first + 0.75], [11.7, Y.first + 1.6]]) {
    piece(B, N, s - 0.4, s + 0.4, 0, 0.02, y - 0.2, y + 0.75, T.grey.map((v) => v * 1.5), 'f');
    casement(B, N, { s, w: 0.42, y0: y, y1: y + 0.5, leaves: 1, sash: T.sash });
  }
  const NL = shift(N);
  casement(B, NL, { ...big, s: 15.6, w: 1.5, y0: Y.second + 0.7, y1: Y.second + 1.75 });
  for (const s of [18.7, 21.3]) casement(B, NL, { ...big, s, w: 0.8, y0: Y.second + 0.7, y1: Y.second + 1.85, leaves: 1, shutters: null });
  casement(B, NL, { ...big, s: 15.4, w: 1.0, y0: Y.first + 0.05, y1: Y.first + 2.05, leaves: 1, rails: [0.4], shutters: T.grey, flowers: null });
  casement(B, NL, { ...big, s: 18.5, w: 0.9, y0: Y.first + 0.7, y1: Y.first + 1.6, shutters: null, flowers: null });
  casement(B, NL, { ...big, s: 20.6, w: 1.6, y0: Y.first + 0.05, y1: Y.first + 2.05, rails: [0.4], shutters: T.grey, flowers: null });
  for (const [F, a] of [[N, 0.04], [N, sN - 0.5], [S, L - 0.5], [S, sS + 0.04], [E, 0.04], [E, E.len - 0.5]]) chain(B, F, a, a + 0.44, house.floor + 0.35, eave(F, a, east) - 0.35);
  if (skin.decals()) B.decal(N, 1.0, 5.2, 0.03, Y.first - 1.95, Y.first - 0.2, 'walserhuus');

  // --- The ground floor's wings under the terraces; the terraces' railings with their boxes of flowers
  const solid = house.parts.filter((p) => p.wing), body = W.body;
  for (const p of solid) {
    const R = outwardRing(p.ring);
    for (let i = 0; i < R.length; i++) {
      const F = wallFrame(R[i], R[(i + 1) % R.length]);
      wall(B, F, 0, F.len, base, p.top, skin.render, T.white);
      const m = onWall(F, F.len / 2, 0.3);
      if (pointInRing(body, ...m) || solid.some((q) => q !== p && pointInRing(q.ring, ...m) && q.top >= p.top)) continue;
      piece(B, F, -0.05, F.len + 0.05, -0.1, 0.06, p.top - 0.02, p.top + 0.05, T.metal, 'ftu');
      if (F.len < 0.8 || p.porch) continue;
      boards(B, F, [0, -0.08, p.top + 0.05], [F.len, -0.08, p.top + 0.05], 0.78, [0.15, 0.09, 0.05], { pitch: 0.22 });
      const n = Math.floor(F.len / 1.7);
      for (let k = 0; k < n; k++) { const s = ((k + 0.5) * F.len) / n; if (F.len > 3) { piece(B, F, s - 0.62, s + 0.62, -0.02, 0.18, p.top + 0.52, p.top + 0.72, T.timber, 'fetu'); piece(B, F, s - 0.6, s + 0.6, -0.04, 0.22, p.top + 0.72, p.top + 0.92, k % 3 === 1 ? [0.06, 0.13, 0.04] : T.flowers, 'fet'); } }
    }
    flatRoof(B, R, p.top);
  }
  porch(B, house, skin, solid.find((p) => p.porch));
  // (the wing's three small windows by the car park)
  const Nw = facing(solid.find((p) => p.north).ring, N.n[0], N.n[1]), gn = house.floor + 0.35;
  for (const s of [2.2, 5.2]) casement(B, Nw, { s, w: 0.5, y0: gn + 0.75, y1: gn + 1.35, leaves: 1, sash: T.sash });

  // --- The south side: doors onto the terrace, the two carved balconies on their posts under the eaves
  const door = { sash: T.sash, casing: T.larch, rim: 0.08, y0: Y.first + 0.1, y1: Y.first + 2.15, rails: [0.4], shutters: T.shutter };
  for (const [s, w] of [[3.4, 1.7], [7.9, 1.0]]) casement(B, shift(S), { ...door, s, w, leaves: w > 1.2 ? 2 : 1 });
  for (const [s, w] of [[sS + 1.6, 1.7], [15.4, 1.8], [21.3, 1.9]]) casement(B, S, { ...door, s, w });
  casement(B, S, { sash: T.sash, casing: T.larch, s: sS + 1.0, w: 0.8, y0: Y.second + 0.75, y1: Y.second + 1.85, leaves: 1 });
  casement(B, S, { sash: T.sash, casing: T.larch, s: 14.1, w: 1.8, y0: Y.second + 0.7, y1: Y.second + 1.85, shutters: T.shutter });
  for (const [s, w, F] of [[3.6, 1.8, shift(S)], [7.2, 1.8, shift(S)], [17.6, 1.6, S], [21.2, 1.8, S]]) casement(B, F, { ...door, s, w, y0: Y.second + 0.05, y1: Y.second + 2.1, shutters: null });
  for (const [s0, s1, R] of [[1.7, 9.4, west], [15.6, 23.0, east]]) {
    const y = Y.second, d = 1.15;
    piece(B, S, s0, s1, 0, d, y - 0.18, y, T.timber, 'fetu');
    for (const [a, b] of [[[s0, d, y], [s1, d, y]], [[s0, 0.05, y], [s0, d, y]], [[s1, 0.05, y], [s1, d, y]]]) boards(B, S, a, b, 0.95, [0.28, 0.17, 0.075], { pitch: 0.2 });
    const n = 3;
    for (let k = 0; k <= n; k++) { const s = s0 + ((s1 - s0) * k) / n; piece(B, S, s - 0.08, s + 0.08, d - 0.1, d + 0.06, y - 0.55, eave(S, s, R) - 0.45, T.timber, 'fket'); }
    piece(B, S, s0 + 0.2, s1 - 0.2, d + 0.02, d + 0.2, y + 0.97, y + 1.17, T.flowers, 'fet');
  }
  // the garden side of the wing: the wide window, the two arches, the windows at the east end
  const Sg = solid.filter((p) => p.south).map((p) => facing(p.ring, S.n[0], S.n[1])), gs = house.floor + 0.15;
  casement(B, Sg[0], { s: Sg[0].len / 2, w: 3.6, y0: gs + 0.75, y1: gs + 2.15, leaves: 4, sash: T.sash, casing: T.larch, rim: 0.08 });
  for (const f of [0.28, 0.74]) arch(B, Sg[1], Sg[1].len * f, 1.35, gs, gs + 1.35);
  casement(B, Sg[2], { s: Sg[2].len / 2, w: 2.8, y0: gs + 0.75, y1: gs + 2.05, leaves: 3, sash: T.sash, casing: T.larch, rim: 0.08 });

  // --- The roofs' bars against the snow, the skylights, the steel chimneys, the step between the two halves
  for (const [R, t0, t1] of [[west, W.r0, mid], [east, mid, W.r1]]) {
    for (const c of [1.6, 3.7, 11.6, 13.8]) beam(B, W.on(R, t0 + 0.3, c, 0.16), W.on(R, t1 - 0.3, c, 0.16), 0.12, 0.12, T.steel);
    for (const [f, c] of [[0.3, 5.4], [0.72, 5.4], [0.3, 10.2], [0.72, 10.2]]) { const q = W.on(R, t0 + (t1 - t0) * f, c, 0.12), p = W.on(R, t0 + (t1 - t0) * f, c + 0.8, 0.12); beam(B, q, p, 0.62, 0.1, T.dark); }
  }
  for (const [R, t, c, w, h] of [[west, 7.3, 3.4, 0.45, 1.5], [east, 18.7, 3.2, 0.45, 1.4], [west, 6.6, 10.2, 0.9, 1.5], [west, 8.4, 10.6, 0.35, 1.3]]) {
    const [x, y, z] = W.on(R, t, c, 0), F = wallFrame([x - w / 2, z], [x + w / 2, z]);
    piece(B, F, 0, w, -w * oval, w * oval, y - 0.3, y + h, T.steel, 'fket');
  }
  hut(B, house, skin);
}
const shift = (F) => ({ ...F, a: onWall(F, 0, 0.08) });

// The porch before the door: a white block with a round arch in its front and in its side, sgraffito round it, a lean-to roof
// of slabs against the terrace
function porch(B, house, skin, part) {
  const F = facing(part.ring, ...house.walser.north), g = house.floor + 0.1, m = F.len / 2, r = 1.55, spring = g + 1.25, y = part.top;
  arch(B, F, m, r, g, spring, true);
  const n = 18;
  for (let k = 0; k <= n; k++) { // (the zigzag round the arch)
    const a0 = Math.PI * (k / (n + 1)), a1 = Math.PI * ((k + 1) / (n + 1)), a = (a0 + a1) / 2, p = (q, rr) => at(F, m - Math.cos(q) * rr, 0.02, spring + Math.sin(q) * rr);
    B.tri('trim', p(a0, r + 0.1), p(a1, r + 0.1), p(a, r + 0.42), undefined, { colour: T.sgraffito });
  }
  for (const s of [m - r - 0.42, m + r + 0.1]) chain(B, F, s, s + 0.32, g + 0.1, spring - 0.05, 0.02);
  const o0 = -2.9, o1 = 0.55, a = -0.45, b = F.len + 0.45, yh = y + 0.95, yl = y - 0.1;
  B.quad('slate', at(F, a, o1, yl), at(F, b, o1, yl), at(F, b, o0, yh), at(F, a, o0, yh));
  B.quad('trim', at(F, b, o1, yl - 0.1), at(F, a, o1, yl - 0.1), at(F, a, o0, yh - 0.1), at(F, b, o0, yh - 0.1), undefined, { colour: T.soffit });
  piece(B, F, a, b, o1 - 0.04, o1, yl - 0.14, yl + 0.02, T.timber, 'fetu');
  for (const s of [a, b]) beam(B, at(F, s, o1, yl + 0.02), at(F, s, o0, yh + 0.02), 0.06, 0.16, T.timber);
  for (let s = 0.2; s < F.len; s += 0.75) piece(B, F, s - 0.05, s + 0.05, 0, o1 - 0.05, yl - 0.2, yl - 0.06, T.larch, 'fetu');
}

// A round arch in a wall: its dark depth with a glazed door in it (or the white hall behind a porch's), the reveal round it
function arch(B, F, s, r, g, spring, hall = false) {
  const n = 12, o = 0.03, back = hall ? [0.36, 0.34, 0.31] : [0.035, 0.03, 0.026], p = (k, rr, oo) => { const a = Math.PI * (k / n); return at(F, s - Math.cos(a) * rr, oo, spring + Math.sin(a) * rr); };
  pane(B, F, s - r, s + r, o, g, spring, back, 'trim');
  for (let k = 0; k < n; k++) {
    B.tri('trim', at(F, s, o, spring), p(k + 1, r, o), p(k, r, o), undefined, { colour: back });
    B.quad('trim', p(k, r, 0.05), p(k + 1, r, 0.05), p(k + 1, r + 0.1, 0.05), p(k, r + 0.1, 0.05), undefined, { colour: hall ? T.white : T.grey });
  }
  if (hall) { // (the door in the shade of the hall)
    pane(B, F, s - r, s + r * 0.2, 0.035, g, spring - 0.2, [0.22, 0.2, 0.18], 'trim');
    panelledLeaf(B, F, s + 0.1, s + 1.1, g, g + 2.0, T.larch, { rows: [0.4, 0.6] });
    return;
  }
  const w = (r * 2 - 0.1) / 3;
  for (let i = 0; i < 3; i++) { pane(B, F, s - r + 0.08 + w * i, s - r + w * (i + 1) - 0.02, 0.06, g + 0.5, spring + (i === 1 ? r * 0.75 : r * 0.35)); piece(B, F, s - r + 0.02 + w * i, s - r + 0.08 + w * i, o, 0.09, g, spring + (i ? r * 0.7 : 0.1), T.sash, 'fe'); }
}

// The log hut by the garden's gate: its logs, the counter's opening under the gable, a roof of slabs
function hut(B, house, skin) {
  const { ring, y, ridge, eaves } = house.walser.hut, R = outwardRing(ring);
  const long = R.map((a, i) => wallFrame(a, R[(i + 1) % R.length])).sort((p, q) => q.len - p.len)[0], half = facing(ring, ...long.u).len / 2;
  const h = (x, z) => ridge - (ridge - eaves) * (Math.abs(-((x - long.a[0]) * long.n[0] + (z - long.a[1]) * long.n[1]) - half) / half);
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]), t = (s) => h(...onWall(F, s)) - 0.1, m = F.len / 2;
    for (const [a, b] of [[0, m], [m, F.len]]) wall(B, F, a, b, y - 0.6, [t(a), t(b)], skin.logs, [0.21, 0.13, 0.07]);
    if (Math.abs(F.len - long.len) > 0.3) { pane(B, F, m - 1.0, m + 0.2, 0.03, y + 0.95, y + 1.85, T.dark, 'trim'); piece(B, F, m - 1.1, m + 0.3, 0, 0.35, y + 0.86, y + 0.94, T.larch, 'fetu'); panelledLeaf(B, F, m + 0.5, m + 1.3, y + 0.05, y + 1.9, T.larch, { cols: 1, rows: [0.5, 0.5] }); }
  }
  const o = 0.4, P = (s, c, dy = 0) => { const [x, z] = onWall(long, s, -c); return [x, ridge - ((ridge - eaves) * Math.abs(c - half)) / half + dy, z]; }, L = long.len + o;
  for (const [c0, c1] of [[-o, half], [half, half * 2 + o]]) {
    B.quad('slate', P(-o, c0, 0.06), P(L, c0, 0.06), P(L, c1, 0.06), P(-o, c1, 0.06));
    B.quad('trim', P(-o, c1, -0.04), P(L, c1, -0.04), P(L, c0, -0.04), P(-o, c0, -0.04), undefined, { colour: T.soffit });
    for (const s of [-o, L]) beam(B, P(s, c0, 0.07), P(s, c1, 0.07), 0.05, 0.16, T.timber);
  }
  for (const c of [-o, half * 2 + o]) beam(B, P(-o, c, 0.07), P(L, c, 0.07), 0.05, 0.14, T.timber);
}

// --- The Restaurant Bergführer ----------------------------------------------------------------------------------------------
/** Besides the engine's logs: the white corner on the lane, the glazed dining room between white pillars, the gable's purlins */
export function buildBergfuehrer(B, house, skin) {
  const K = house.guide, W = wallFrame(...K.lane), y0 = house.base, top = (s) => K.roofAt(...onWall(W, s, -0.02)) - 0.12;
  // the white strip at the north end of the lane's gable, two windows behind wrought grilles in it
  wall(B, W, 0, K.white, y0, [top(0), top(K.white)], skin.render, T.white, 0.1);
  const end = wallFrame(onWall(W, K.white, 0.1), onWall(W, K.white, 0));
  wall(B, end, 0, 0.1, y0, top(K.white), skin.render, T.white);
  const V = { ...W, a: onWall(W, 0, 0.1) };
  for (const y of [house.floor + 0.75, house.floor + 2.8]) { casement(B, V, { s: K.white / 2, w: 0.8, y0: y, y1: y + 0.85, sash: T.white, leaves: 2 }); grille(B, V, K.white / 2 - 0.5, K.white / 2 + 0.5, y - 0.1, y + 0.95); }
  for (const f of [0.04, 0.27, 0.5, 0.73, 0.96]) { const s = W.len * f; piece(B, W, s - 0.11, s + 0.11, 0, 0.75, top(s) - 0.32, top(s) - 0.05, T.timber, 'fetu'); }
  // its board between the two rows of windows, towards the terrace
  if (skin.decals()) { const y = house.floor + 1.95; piece(B, W, 8.3, 10.3, 0, 0.06, y, y + 0.73, T.timber, 'fetu'); B.decal(W, 8.33, 10.27, 0.075, y + 0.03, y + 0.7, 'bergfuehrer'); }
  // the dining room: white pillars, panes between them from the parapet up to the brown board under the eaves
  for (const [a, b, n] of K.room) {
    const F = wallFrame(a, b), g = Math.max(...[0.1, 0.5, 0.9].map((f) => groundHeight(...onWall(F, F.len * f, 0.4)))), yb = Math.min(...[0.05, 0.95].map((f) => K.roomAt(...onWall(F, F.len * f, -0.05)))) - 0.12, sill = Math.max(g + 0.95, yb - 2.3), w = F.len / n;
    piece(B, F, 0, F.len, 0, 0.12, yb - 0.32, yb + 0.05, T.timber, 'fetu');
    piece(B, F, 0, F.len, 0, 0.06, sill - 0.5, sill, T.darkLog, 'ft');
    for (let i = 0; i <= n; i++) { const s = Math.max(0.24, Math.min(F.len - 0.24, w * i)); piece(B, F, s - 0.24, s + 0.24, 0, 0.22, y0, yb - 0.3, T.white, 'fe'); }
    for (let i = 0; i < n; i++) { pane(B, F, w * i, w * (i + 1), 0.03, sill, yb - 0.32); piece(B, F, w * (i + 0.5) - 0.03, w * (i + 0.5) + 0.03, 0.03, 0.08, sill, yb - 0.32, T.sash, 'fe'); }
  }
}

// --- The church --------------------------------------------------------------------------------------------------------------
/**
 * The little church of Sertig Dörfli: a square white tower with a shingled belfry under a flared spire of eight sides, the
 * nave behind it under its steep roof, the arched door and two small windows on the side to the hamlet
 */
export function buildChurch(B, house, skin) {
  const K = house.church, base = house.base, tower = outwardRing(house.parts[0].ring), nave = outwardRing(house.parts[1].ring), [cx, cz] = K.centre;
  const under = (F, s) => K.roofAt(...onWall(F, s, -0.02)) - 0.1;
  for (let i = 0; i < 4; i++) {
    const F = wallFrame(tower[i], tower[(i + 1) % 4]);
    wall(B, F, 0, F.len, base, K.belfry, skin.render, T.white);
    // the belfry: a skirt of brown shingles, the open sound holes over it between its corner posts
    piece(B, F, -0.1, F.len + 0.1, 0, 0.1, K.belfry - 0.04, K.belfry, T.timber, 'fu');
    wall(B, F, -0.1, F.len + 0.1, K.belfry, K.sound, skin.logs, [0.17, 0.07, 0.035], 0.1);
    pane(B, F, 0, F.len, -0.05, K.sound, K.eave + 0.1, T.dark, 'trim');
    piece(B, F, -0.12, F.len + 0.12, 0.02, 0.14, K.sound - 0.05, K.sound + 0.05, T.timber, 'fetu');
    for (const s of [0.05, F.len / 2, F.len - 0.05]) piece(B, F, s - 0.09, s + 0.09, -0.05, 0.12, K.sound, K.eave + 0.1, T.timber, 'fe');
  }
  // the spire: eight sides, flared out at the eaves, the weathercock on its rod
  const turn = Math.atan2(tower[1][1] - tower[0][1], tower[1][0] - tower[0][0]) + Math.PI / 8;
  const P = (k, r, y) => { const a = turn + (k * Math.PI) / 4, R = r / Math.cos(Math.PI / 8); return [cx + Math.cos(a) * R, y, cz + Math.sin(a) * R]; };
  for (let k = 0; k < 8; k++) {
    for (let j = 0; j + 1 < K.spire.length; j++) { const [r0, y0] = K.spire[j], [r1, y1] = K.spire[j + 1]; B.quad('slate', P(k + 1, r0, y0), P(k, r0, y0), P(k, r1, y1), P(k + 1, r1, y1)); }
    const [r, y] = K.spire[0];
    B.tri('trim', P(k, r, y - 0.05), P(k + 1, r, y - 0.05), [cx, y + 0.1, cz], undefined, { colour: T.soffit });
    beam(B, P(k, r, y + 0.03), P(k + 1, r, y + 0.03), 0.04, 0.1, T.timber, { ends: false });
  }
  const tip = K.spire.at(-1)[1], F0 = wallFrame([cx - 0.5, cz], [cx + 0.5, cz]);
  piece(B, F0, 0.48, 0.52, -0.02, 0.02, tip - 0.2, tip + 1.15, T.dark, 'fke');
  piece(B, F0, 0.42, 0.58, -0.08, 0.08, tip + 0.1, tip + 0.24, T.gold, 'fketu');
  for (const flip of [0, 1]) { // (the cock, seen from both sides)
    const Q = flip ? wallFrame([cx + 0.5, cz], [cx - 0.5, cz]) : F0, q = (s) => (flip ? 1 - s : s), y = tip + 0.72;
    for (const t of [[[0.2, 0.3], [0.62, 0.02], [0.72, 0.22]], [[0.2, 0.3], [0.72, 0.22], [0.45, 0.24]], [[0.62, 0.1], [0.8, 0.42], [0.66, 0.4]]]) { const p = t.map(([s, dy]) => at(Q, q(s), 0.015, y + dy)); B.tri('trim', ...(flip ? [p[0], p[2], p[1]] : p), undefined, { colour: T.gold }); }
  }

  // --- The nave: white walls up under the steep roof, the purlins' heads at the gable, its two round holes
  for (let i = 0; i < nave.length; i++) {
    const F = wallFrame(nave[i], nave[(i + 1) % nave.length]), gable = Math.abs(under(F, F.len / 2) - under(F, 0)) > 0.5, m = F.len / 2;
    for (const [a, b] of gable ? [[0, m], [m, F.len]] : [[0, F.len]]) wall(B, F, a, b, base, [under(F, a), under(F, b)], skin.render, T.white);
    if (gable) for (const f of [0.06, 0.28, 0.72, 0.94]) { const s = F.len * f; piece(B, F, s - 0.09, s + 0.09, 0, 0.2, under(F, s) - 0.22, under(F, s) - 0.04, T.timber, 'fetu'); }
  }
  const E = facing(nave, ...K.gable), D = facing(nave, ...K.door), disc = (F, s, y, r) => { for (let k = 0; k < 10; k++) { const p = (q) => at(F, s + Math.cos((q * Math.PI) / 5) * r, 0.02, y + Math.sin((q * Math.PI) / 5) * r); B.tri('trim', at(F, s, 0.02, y), p(k), p(k + 1), undefined, { colour: T.dark }); } };
  for (const s of [E.len / 2 - 0.42, E.len / 2 + 0.42]) disc(E, s, K.ridge - 1.35, 0.15);
  const g = groundHeight(...onWall(D, 3.1, 0.5)) + 0.06, small = (s, shut) => {
    const y = g + 1.05;
    piece(B, D, s - 0.36, s + 0.36, 0, 0.02, y - 0.14, y + 1.12, T.grey.map((v) => v * 1.4), 'f');
    if (shut) panelledLeaf(B, D, s - 0.26, s + 0.26, y, y + 0.95, T.shutter, { cols: 1, rows: [1] });
    else casement(B, D, { s, w: 0.42, y0: y, y1: y + 0.9, leaves: 1, rails: [0.5], sash: T.shutter });
  };
  small(1.2, true); small(5.0, false);
  // the arched oak door with its stone reveal and step
  const s = 3.1, r = 0.58, spring = g + 1.55, n = 8, arc = (k, rr, o) => at(D, s - Math.cos((Math.PI * k) / n) * rr, o, spring + Math.sin((Math.PI * k) / n) * rr);
  piece(B, D, s - r - 0.14, s + r + 0.14, 0, 0.03, g, spring, T.grey, 'fe');
  panelledLeaf(B, D, s - r, s + r, g, spring, T.shutter, { rows: [0.5, 0.5] });
  for (let k = 0; k < n; k++) { B.tri('trim', at(D, s, 0.03, spring), arc(k + 1, r + 0.14, 0.03), arc(k, r + 0.14, 0.03), undefined, { colour: T.grey }); B.tri('trim', at(D, s, 0.05, spring), arc(k + 1, r, 0.05), arc(k, r, 0.05), undefined, { colour: T.shutter }); }
  piece(B, D, s - 0.8, s + 0.8, 0, 0.45, g - 0.5, g, T.stone, 'fet');
  // the slit in the tower's front
  const Fw = facing(tower, ...K.front), ty = groundHeight(...onWall(Fw, Fw.len / 2, 0.5)) + 2.1;
  casement(B, Fw, { s: Fw.len / 2, w: 0.34, y0: ty, y1: ty + 1.0, leaves: 1, sash: T.shutter, casing: T.grey, rim: 0.06 });
  // the churchyard's wall round the pine
  dryWall(B, K.yard, (x, z) => groundHeight(x, z) + 0.8, { w: 0.5 });
}
/** The churchyard wall's colliders */
export const churchBarriers = (K) => K.yard.slice(1).map((b, i) => { const a = K.yard[i], g = Math.min(groundHeight(...a), groundHeight(...b)); return barrier(a, b, 0.5, g - 0.5, g + 1.0); });
