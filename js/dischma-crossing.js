import { addLevelArea, groundHeight } from './terrain.js';
import { flatRoof } from './building-kit.js';
import { BEDS, COLOURS, handHouse, insetRing, onWall, outwardRing, pointInRing, roofY, wallFacing, wallFrame } from './dischma-row-a-data.js';
import {
  at, barrier, beam, boards, bracket, casement, dryWall, flight, flowerBox, grille, level, pane, panelledLeaf, picketFence, piece, rafters, roundedRing, shifted
} from './house-details.js';

// The two houses at the start of the Dischmastrasse, on its south side before the level crossing, piece by piece after the
// user's own photographs of 24 December 2026 (the notes in js/dischma-row-a-data.js say which picture shows what): number 2
// in black round-cut shingles over its cream garage floor, and the old log chalet over the Flüela Garage with its glazed
// porch and outside stair; the drive between them stays open. js/dischma-row-a.js builds them into the row's own meshes
// (`skin` hands over how its walls' material wants render, logs and shingles), so they cost no material of their own but the
// lawn's and the brown roof's, both the stock roof skin.

const C = COLOURS;
const T = {
  black: [0.022, 0.021, 0.021], soffit: [0.045, 0.032, 0.024], garage: [0.07, 0.048, 0.032], white: [0.62, 0.61, 0.57],
  deck: [0.125, 0.085, 0.055], iron: [0.03, 0.03, 0.033], brass: [0.35, 0.24, 0.08], metal: [0.2, 0.21, 0.22],
  darkLog: [0.085, 0.043, 0.023], casing: [0.12, 0.05, 0.026], redRail: [0.2, 0.055, 0.03], gate: [0.13, 0.066, 0.035],
  stone: [0.27, 0.265, 0.245], brick: [0.3, 0.16, 0.11], paving: [0.2, 0.19, 0.18], copper: [0.16, 0.11, 0.08]
};
const ringOf = (bed) => bed.ring.map(([s, o]) => onWall(bed.F, s, o));
const flat = (ring) => ring.flat();
// (s, o) of a world point in a wall's frame
const inFrame = (F, x, z) => { const dx = x - F.a[0], dz = z - F.a[1]; return [dx * F.u[0] + dz * F.u[1], dx * F.n[0] + dz * F.n[1]]; };
const strip = (F, s0, s1, o0, o1) => [onWall(F, s0, o0), onWall(F, s1, o0), onWall(F, s1, o1), onWall(F, s0, o1)];

// --- Where one walks: the beds, the stairs up to the doors, the landing and the porch (js/terrain.js)
{
  const { two, chalet } = BEDS, slope = (F, s0, y0, s1, y1) => (x, z) => y0 + (y1 - y0) * Math.max(0, Math.min(1, (inFrame(F, x, z)[0] - s0) / (s1 - s0)));
  addLevelArea(flat(ringOf(two)), two.y());
  addLevelArea(flat(ringOf(chalet)), (x, z) => chalet.y(...inFrame(chalet.F, x, z)));
  const L2 = handHouse('two').levels, LC = handHouse('chalet').levels, a = two.stair, b = chalet.stair;
  addLevelArea(flat(strip(two.F, a.s0, a.s1, 0, a.o1)), slope(two.F, a.s0, L2.landing, a.s1, L2.bed));
  addLevelArea(flat(strip(two.F, two.landing.s0, two.landing.s1, 0, two.landing.o)), L2.landing);
  addLevelArea(flat(strip(chalet.F, b.s1, b.s0, b.o0, b.o1)), slope(chalet.F, b.s0, LC.porch, b.s1, chalet.y(0, 1)));
  // (the steps from the street up to number 2's garden, from the pavement by the crossing up to the chalet's)
  const G = streetSteps(two), K = sideSteps(chalet);
  addLevelArea(flat(strip(G.F, G.s0, G.s1, G.o0, G.o1)), (x, z) => G.y0 + (G.y1 - G.y0) * Math.max(0, Math.min(1, (inFrame(G.F, x, z)[1] - G.o0) / (G.o1 - G.o0))));
  addLevelArea(flat(strip(K.F, K.s1, K.s0, K.o0, K.o1)), slope(K.F, K.s0, K.y0, K.s1, K.y1));
}
// Number 2's steps lead out through the wall's gate towards the street: in the street wall's frame
function streetSteps(bed) {
  const W = streetWall(bed), s0 = bed.gate.s0 - bed.ring[1][0], y1 = groundHeight(...onWall(W, s0 + 0.5, 0.25));
  return { F: W, s0, s1: s0 + 1.1, o0: -0.55, o1: 0.2, y0: bed.y(), y1 };
}
// The chalet's lead down along the house to the pavement at its east corner
function sideSteps(bed) {
  const s1 = bed.ring[0][0] - 0.05, y1 = groundHeight(...onWall(bed.F, s1 - 0.3, 0.7)), y0 = bed.y(0, 0.7), run = Math.min(2.6, ((y0 - y1) / 0.18) * 0.26);
  return { F: bed.F, s0: s1 + run, s1, o0: 0.05, o1: 1.15, y0, y1 };
}
// The wall of a bed along the street, seen from it
function streetWall(bed) { return wallFrame(onWall(bed.F, ...bed.ring[1]), onWall(bed.F, ...bed.ring[2])); }

/** The colliders of what stands before the two houses: the dry walls, the fences, the stairs' and the landing's rails */
export function crossingColliders() {
  const out = [], { two, chalet } = BEDS;
  const along = (F, s0, o0, s1, o1, w, y0, y1) => out.push(barrier(onWall(F, s0, o0), onWall(F, s1, o1), w, y0, y1));
  const N = two.F, W = streetWall(two), G = streetSteps(two), L2 = handHouse('two').levels, low = L2.bed - 1.6;
  along(N, two.ring[0][0], 0.1, ...two.ring[1], 0.36, low, L2.bed + 0.95);
  along(W, 0, 0, G.s0, 0, 0.36, low, L2.bed + 0.95);
  along(W, G.s1, 0, W.len, 0, 0.36, low, L2.bed + 0.95);
  along(N, ...two.ring[2], two.ring[3][0], 0.1, 0.12, low, L2.bed + 0.95);
  const D = two.landing, S = two.stair;
  along(N, D.s0, D.o, D.s1, D.o, 0.1, L2.landing - 0.3, L2.landing + 1);
  along(N, D.s0, 0, D.s0, D.o, 0.1, L2.landing - 0.3, L2.landing + 1);
  along(N, S.s0, S.o1, S.s1, S.o1, 0.1, L2.bed - 0.5, L2.landing + 0.6);
  for (const [a, b] of sideFence()) out.push(barrier(a, b, 0.12, groundHeight(...a) - 0.4, groundHeight(...a) + 0.95));
  const F = chalet.F, K = sideSteps(chalet), V = streetWall(chalet), LC = handHouse('chalet').levels, base = LC.bed - 2.6;
  along(V, 0, 0, V.len, 0, 0.4, base, LC.bed + 0.1);
  along(F, chalet.ring[0][0], K.o1 + 0.1, ...chalet.ring[1], 0.4, base, LC.bed + 0.1);
  along(F, ...chalet.ring[2], chalet.ring[3][0], 0, 0.4, base, LC.bed + 0.1);
  const P = chalet.porch, R = chalet.stair;
  along(F, (P.s0 + P.s1) / 2, 0, (P.s0 + P.s1) / 2, P.o, P.s1 - P.s0, base, LC.porch + 3);
  along(F, R.s0, R.o1, R.s1, R.o1, 0.1, LC.bed - 0.6, LC.porch + 0.9);
  return out;
}
// The picket fence round the strip on number 2's side to the drive: from its corner by the garage out and along the drive
function sideFence() {
  const E = wallFacing(handHouse('two').parts[0].ring, 1, 0), s = E.len - 0.3;
  const pts = [onWall(E, s, 0.08), onWall(E, s, 1.15), onWall(E, -2.6, 1.15)];
  return [[pts[0], pts[1]], [pts[1], pts[2]]];
}

// --- Number 2 --------------------------------------------------------------------------------------------------------------
export function buildNumberTwo(B, house, skin) {
  const ring = outwardRing(house.parts[0].ring), L = house.levels, top = house.parts[0].top, base = house.base;
  // the walls: the cream floor on its grey foot, the shingles a hand out over it, both round the corners
  const inner = roundedRing(ring, 0.32), outer = roundedRing(insetRing(ring, -0.06), 0.38);
  const wall = (pts, draw) => {
    let u = 0;
    for (let i = 0; i < pts.length; i++) {
      const F = wallFrame(pts[i], pts[(i + 1) % pts.length]), n = Math.max(1, Math.round(F.len / 1.6));
      if (F.len < 1e-3) continue;
      for (let k = 0; k < n; k++) draw(F, (F.len * k) / n, (F.len * (k + 1)) / n, u);
      u += F.len;
    }
  };
  const foot = (F, s) => Math.max(L.bed - 0.15, groundHeight(...onWall(F, s, 0.4)) + 0.2);
  wall(inner, (F, s0, s1) => {
    const g0 = foot(F, s0), g1 = foot(F, s1);
    B.quad('walls', at(F, s0, 0, base), at(F, s1, 0, base), at(F, s1, 0, g1), at(F, s0, 0, g0), skin.render([s0, s1], [base, base, g1, g0]), { colour: C.foot });
    B.quad('walls', at(F, s0, 0, g0), at(F, s1, 0, g1), at(F, s1, 0, L.shingles), at(F, s0, 0, L.shingles), skin.render([s0, s1], [g0, g1, L.shingles, L.shingles]), { colour: C.peach });
  });
  wall(outer, (F, s0, s1, u) => {
    B.quad('walls', at(F, s0, 0, L.shingles), at(F, s1, 0, L.shingles), at(F, s1, 0, top), at(F, s0, 0, top), skin.shingles([u + s0, u + s1], [L.shingles, top]), { colour: C.shingle });
    // (their lowest row stands off the render)
    B.quad('trim', at(F, s0, -0.07, L.shingles), at(F, s1, -0.07, L.shingles), at(F, s1, 0, L.shingles), at(F, s0, 0, L.shingles), undefined, { colour: T.black });
  });

  // the flat roof far out over them: its edge, the boards under it, the rafters
  const R = outwardRing(house.flat.ring), y = house.flat.y;
  flatRoof(B, R, y);
  level(B, R, top - 0.02, { up: false, colour: T.soffit });
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    piece(B, F, 0, F.len, -0.05, 0, top - 0.06, y - 0.07, T.black, 'f');
    piece(B, F, -0.03, F.len + 0.03, -0.1, 0.03, y - 0.07, y + 0.02, T.metal, 'fetu');
    const V = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    rafters(B, V, 0.75, V.len - 0.75, 0.9, top - 0.02, T.soffit);
    // (at the corner a hip and a strut each side of it)
    const p = V.a, q = R[i], y0 = top - 0.03;
    beam(B, [p[0], y0, p[1]], [q[0], y0, q[1]], 0.12, 0.15, T.soffit);
    for (const Q of [wallFrame(p, ring[(i + 1) % ring.length]), wallFrame(ring[(i + ring.length - 1) % ring.length], p)]) {
      const own = Q.a === p, s = own ? -0.42 : Q.len + 0.42, e = onWall(Q, s, 0.92);
      beam(B, [p[0], y0, p[1]], [e[0], y0, e[1]], 0.1, 0.14, T.soffit);
    }
  }

  // The street side: the garage's two panelled leaves, the number over them, the meter's cupboard, the cellar's window
  const { two } = BEDS, N = two.F, S = shifted(N, 0.06), g = groundHeight(...onWall(N, 2, 0.5)) + 0.02, gTop = L.shingles - 0.14;
  piece(B, N, 0.55, 3.42, 0, 0.03, g, gTop + 0.07, T.black, 'fet');
  panelledLeaf(B, N, 0.63, 1.965, g, gTop, T.garage, { o: 0.05 });
  panelledLeaf(B, N, 1.985, 3.34, g, gTop, T.garage, { o: 0.05 });
  for (const [s, d] of [[0.6, 1], [3.37, -1]]) for (const f of [0.14, 0.84]) {
    const y = g + (gTop - g) * f;
    piece(B, N, Math.min(s, s + d * 0.34), Math.max(s, s + d * 0.34), 0.078, 0.1, y - 0.03, y + 0.03, T.black, 'ftu');
  }
  piece(B, N, 2.02, 2.16, 0.08, 0.13, g + 1.05, g + 1.08, T.black, 'fetu');
  level(B, strip(N, 0.45, 3.5, 0, 0.75), g + 0.01, { colour: T.paving });
  B.decal(N, 0.36, 0.6, 0.02, L.shingles - 0.28, L.shingles - 0.08, 'two');
  const m0 = 3.72, my = L.bed + 0.42;
  piece(B, N, m0, m0 + 0.42, 0, 0.015, my, my + 0.62, C.peach.map((v) => v * 0.86), 'fet');
  for (let k = 0; k < 3; k++) pane(B, N, m0 + 0.13 + k * 0.07, m0 + 0.15 + k * 0.07, 0.02, my + 0.38, my + 0.52, T.black, 'trim');
  casement(B, N, { s: 7.9, w: 0.55, y0: L.bed + 0.55, y1: L.bed + 0.98, leaves: 1, sash: T.metal });
  // over them the vent, the glazed door with its lantern, the two small white windows
  pane(B, S, 0.86, 1.14, 0.03, -0.6, -0.3, [0.4, 0.37, 0.3], 'trim');
  for (let k = 0; k < 5; k++) pane(B, S, 0.9, 1.1, 0.04, -0.57 + k * 0.05, -0.545 + k * 0.05, T.black, 'trim');
  const d0 = 3.24, d1 = 4.08, dy = L.landing + 0.05, dTop = -0.64;
  piece(B, S, d0 - 0.12, d1 + 0.12, 0, 0.05, dy, dTop + 0.12, T.black, 'fet');
  piece(B, S, d0 - 0.2, d1 + 0.2, 0, 0.18, dTop + 0.12, dTop + 0.18, T.black, 'fetu');
  piece(B, S, d0, d1, 0.05, 0.08, dy, dTop, T.casing, 'fet');
  pane(B, S, d0 + 0.13, d1 - 0.13, 0.09, dy + 0.62, dTop - 0.12, T.white, 'trim');
  for (let k = 0; k < 3; k++) { const h = (dTop - 0.15 - dy - 0.65) / 3; pane(B, S, d0 + 0.16, d1 - 0.16, 0.11, dy + 0.65 + k * h, dy + 0.65 + (k + 1) * h - 0.035); }
  piece(B, S, d1 - 0.1, d1 - 0.06, 0.08, 0.14, dy + 0.95, dy + 1.1, T.brass, 'fet');
  beam(B, at(S, d0 - 0.3, 0, dTop - 0.1), at(S, d0 - 0.3, 0.3, dTop - 0.02), 0.03, 0.03, T.iron);
  piece(B, S, d0 - 0.38, d0 - 0.22, 0.2, 0.36, dTop - 0.32, dTop - 0.08, T.brass, 'etu');
  pane(B, S, d0 - 0.36, d0 - 0.24, 0.365, dTop - 0.3, dTop - 0.1);
  const small = { w: 0.56, y0: -1.75, y1: -0.7, leaves: 1, rails: [0.42], sash: T.white, casing: T.black, rim: 0.12, hood: T.black, sill: T.white };
  casement(B, S, { ...small, s: 5.18 });
  casement(B, S, { ...small, s: 6.4 });
  // the landing before the door on its two posts, the stair down into the garden, boards for a railing
  const D = two.landing, K = two.stair;
  piece(B, N, D.s0, D.s1, 0, D.o, L.landing - 0.2, L.landing, T.deck, 'fetu');
  for (const s of [D.s0 + 0.08, D.s1 - 0.08]) beam(B, at(N, s, 0, L.landing - 0.75), at(N, s, D.o - 0.1, L.landing - 0.18), 0.1, 0.12, T.deck);
  boards(B, N, [D.s0, D.o, L.landing], [D.s1, D.o, L.landing], 0.95, T.deck);
  boards(B, N, [D.s0, 0.08, L.landing], [D.s0, D.o, L.landing], 0.95, T.deck);
  flight(B, N, K.s0, L.landing, K.s1, L.bed, K.o0, K.o1, { tread: T.deck, open: true });
  boards(B, N, [K.s0, D.o, L.landing], [K.s1, K.o1, L.bed], 0.95, T.deck);
  for (const [s, y0] of [[D.s0, L.landing - 0.3], [D.s1, L.landing - 0.3], [K.s1, L.bed - 0.3]]) piece(B, N, s - 0.06, s + 0.06, D.o - 0.06, D.o + 0.08, y0, y0 + 1.42, T.deck, 'fket');
  // (two pots on the landing's rail)
  for (const s of [D.s0 + 0.5, D.s0 + 0.95]) { piece(B, N, s - 0.09, s + 0.09, D.o - 0.09, D.o + 0.09, L.landing + 1.0, L.landing + 1.17, T.brick, 'fketu'); piece(B, N, s - 0.12, s + 0.12, D.o - 0.12, D.o + 0.12, L.landing + 1.17, L.landing + 1.36, [0.05, 0.11, 0.03], 'fket'); }

  // The other sides: two tall windows with flower boxes to the drive, one and a hatch on the west; to the south a glazed door
  // and two windows (guessed)
  const E = shifted(wallFacing(ring, 1, 0), 0.06), V = shifted(wallFacing(ring, -1, 0), 0.06), Z = shifted(wallFacing(ring, 0, 1), 0.06);
  const tall = { y0: -1.98, y1: -0.62, leaves: 2, rails: [0.36, 0.68], sash: T.white, casing: T.black, rim: 0.11, hood: T.black };
  for (const [s, w] of [[E.len - 1.75, 1.12], [E.len - 4.1, 0.9]]) { casement(B, E, { ...tall, s, w }); flowerBox(B, E, s - w / 2, s + w / 2, tall.y0 - 0.14, [0.09, 0.1, 0.05]); }
  casement(B, V, { ...tall, s: 2.35, w: 0.95 });
  pane(B, wallFacing(ring, -1, 0), 2.3, 2.95, 0.02, L.bed + 0.1, L.bed + 1.2, C.peach.map((v) => v * 0.8), 'trim');
  casement(B, Z, { ...tall, s: 3.2, w: 1.1 });
  casement(B, Z, { ...tall, s: 8.6, w: 1.1 });
  casement(B, Z, { ...tall, s: 5.9, w: 1.7, y0: -2.45 });

  // The garden: the bed behind its dry wall with the picket fence on it, the steps through the gate, the fence to the drive
  level(B, ringOf(two), two.y(), { bucket: 'lawn' });
  const W = streetWall(two), G = streetSteps(two), rim = () => L.bed + 0.1;
  dryWall(B, [onWall(N, two.ring[0][0], 0.02), onWall(N, ...two.ring[1])], rim);
  dryWall(B, [W.a, onWall(W, G.s0)], rim);
  dryWall(B, [onWall(W, G.s1), onWall(W, W.len)], rim);
  const onBed = { foot: () => L.bed + 0.1, h: 0.72, sunk: 0 };
  picketFence(B, [onWall(N, two.ring[0][0], 0.9), onWall(N, ...two.ring[1])], onBed);
  picketFence(B, [W.a, onWall(W, G.s0)], onBed);
  picketFence(B, [onWall(W, G.s1), onWall(W, W.len)], onBed);
  picketFence(B, [onWall(N, ...two.ring[2]), onWall(N, two.ring[3][0], 0.1)], { foot: () => L.bed });
  const n = Math.max(1, Math.round((G.y0 - G.y1) / 0.17));
  for (let k = 0; k < n; k++) { const o = G.o1 - ((G.o1 - G.o0) * k) / n, y = G.y1 + ((G.y0 - G.y1) * (k + 1)) / n; piece(B, G.F, G.s0, G.s1, G.o0, o, G.y1 - 0.4, y, T.stone, 'fet'); }
  const [[p, q], [, r]] = sideFence();
  picketFence(B, [p, q, r]);
}

// --- The chalet ------------------------------------------------------------------------------------------------------------
export function buildChalet(B, house, skin) {
  const L = house.levels, base = house.base, [main, attic] = house.roofs, body = outwardRing(house.parts[0].ring);
  const under = (F, s) => roofY(main, ...onWall(F, s, -0.02)) - 0.12;
  // the walls: white render, its foot grey-beige towards the garden and the drive, brown logs from the first floor up into
  // the gables
  const face = (F, foot) => {
    const cuts = [0, F.len], mid = F.len / 2;
    // (a gable's wall in two halves under the ridge)
    let ridge = mid;
    for (let s = 0; s <= F.len; s += 0.02) if (under(F, s) > under(F, ridge)) ridge = s;
    if (under(F, ridge) - under(F, 0) > 0.3) cuts.splice(1, 0, ridge);
    const y = foot ?? base;
    if (foot) B.quad('walls', at(F, 0, 0, base), at(F, F.len, 0, base), at(F, F.len, 0, y), at(F, 0, 0, y), skin.render([0, F.len], [base, base, y, y]), { colour: C.beigeFoot });
    B.quad('walls', at(F, 0, 0, y), at(F, F.len, 0, y), at(F, F.len, 0, L.logs), at(F, 0, 0, L.logs), skin.render([0, F.len], [y, y, L.logs, L.logs]), { colour: C.white });
    for (let i = 0; i + 1 < cuts.length; i++) {
      const [a, b] = [cuts[i], cuts[i + 1]], ya = under(F, a), yb = under(F, b);
      B.quad('walls', at(F, a, 0.05, L.logs), at(F, b, 0.05, L.logs), at(F, b, 0.05, yb), at(F, a, 0.05, ya), skin.logs([a, b], [L.logs, L.logs, yb, ya]), { colour: C.oldLogs });
    }
    piece(B, F, -0.06, F.len + 0.06, 0, 0.1, L.logs - 0.07, L.logs + 0.02, T.metal, 'fetu');
  };
  // the ends of the logs where a wall inside meets the front, and at the corners: a stack of them standing out
  const logEnds = (F, s, y1 = under(F, s) - 0.02, w = 0.2) => {
    let k = 0;
    for (let y = L.logs + 0.02; y < y1 - 0.05; y += 0.2, k++) { const c = T.darkLog.map((v) => v * (k % 2 ? 1.2 : 0.95)); piece(B, F, s - w / 2, s + w / 2, 0.05, k % 2 ? 0.23 : 0.19, y, Math.min(y + 0.19, y1), c, 'fetu'); }
  };
  const N = BEDS.chalet.F, W = wallFacing(body, -1, 0), E = wallFacing(body, 1, 0), S = wallFacing(body, 0, 1);
  face(N, -3.55); face(W, -3.5); face(E, null); face(S, null);
  for (const F of [N, W, E, S]) for (const s of [0.1, F.len - 0.1]) logEnds(F, s);

  // The roof is the row's own (js/dischma-row-a.js roof()); under its verges the purlins on their brackets, under its eaves
  // the rafters and the gutters
  for (const F of [W, E]) {
    const out = F === W ? 1.4 : 1.26;
    for (const f of [0.02, 0.26, 0.5, 0.74, 0.98]) {
      const s = F.len * f, y = under(F, Math.max(0.05, Math.min(F.len - 0.05, s)));
      bracket(B, F, Math.max(0.12, Math.min(F.len - 0.12, s)), out, y + 0.02, T.darkLog, { steps: f === 0.5 ? 4 : 3 });
    }
  }
  for (const F of [N, S]) {
    const n = 11, out = 1.42;
    for (let i = 0; i <= n; i++) {
      const s = 0.15 + ((F.len - 0.3) * i) / n, y0 = roofY(main, ...onWall(F, s, 0.01)) - 0.11, y1 = roofY(main, ...onWall(F, s, out)) - 0.11;
      beam(B, at(F, s, 0.02, y0), at(F, s, out, y1), 0.12, 0.15, T.darkLog, { top: false });
    }
    const yg = roofY(main, ...onWall(F, F.len / 2, 1.5)) - 0.02;
    piece(B, F, -1.35, F.len + 1.35, 1.5, 1.64, yg - 0.14, yg, T.copper, 'fketu');
    for (const s of [0.1, F.len - 0.1]) bracket(B, F, s, 1.15, under(F, s) - 0.05, T.darkLog, { steps: 4, h: 0.2 });
  }

  // --- The street side: the carved inscription between the corner and the downpipe (its words cannot be read in the
  // photograph: rows of carved strokes stand for them), the pegs over it, the window by the porch, the grille in the garden
  B.decal(N, 0.75, 2.95, 0.07, -0.95, 0.35, 'verse');
  for (let k = 0; k < 4; k++) piece(B, N, 0.95 + k * 0.6, 1.07 + k * 0.6, 0.05, 0.2, 0.48, 0.6, T.black, 'fetu');
  beam(B, at(N, 2.4, 1.5, 2.2), at(N, 3.25, 0.12, 1.45), 0.09, 0.09, T.copper);
  piece(B, N, 3.2, 3.3, 0.07, 0.17, BEDS.chalet.y(0, 0.2), 1.45, T.copper, 'fe');
  casement(B, shifted(N, 0.05), { s: 5.2, w: 0.72, y0: -1.35, y1: 0.05, leaves: 1, rails: [0.6], sash: T.white, casing: T.casing, rim: 0.12, hood: T.casing });
  casement(B, N, { s: 1.6, w: 1.1, y0: -3.35, y1: -2.45, leaves: 2, sash: T.white, sill: T.stone });
  grille(B, N, 0.95, 2.25, -3.45, -2.4);
  porch(B, house, N);

  // --- The gable to the drive: two walls inside it showing their logs' ends, windows in brown casings on both floors,
  // wrought grilles on the ground floor's, a small door
  const log = { leaves: 2, rails: [0.6], sash: T.white, casing: T.casing, rim: 0.12, sill: T.casing, hood: T.casing };
  const Wl = shifted(W, 0.05);
  for (const s of [4.35, 9.0]) logEnds(W, s);
  for (const [s, w] of [[2.5, 0.8], [5.9, 1.15], [7.7, 0.62], [10.5, 1.0]]) casement(B, Wl, { ...log, s, w, y0: -1.05, y1: 0.1 });
  for (const [s, w] of [[2.4, 0.78], [6.0, 1.05], [7.5, 1.05], [10.9, 0.78]]) casement(B, Wl, { ...log, s, w, y0: 1.55, y1: 2.55 });
  for (const [s, w] of [[1.75, 1.1], [4.5, 0.62]]) {
    casement(B, W, { s, w, y0: -3.25, y1: -2.35, leaves: w > 1 ? 2 : 1, sash: T.white, sill: T.stone });
    grille(B, W, s - w / 2 - 0.12, s + w / 2 + 0.12, -3.38, -2.3);
  }
  const wg = groundHeight(...onWall(W, 6.3, 0.5)) + 0.05;
  piece(B, W, 5.8, 6.8, 0, 0.05, wg, wg + 2.1, T.stone, 'fet');
  panelledLeaf(B, shifted(W, 0.03), 5.88, 6.72, wg, wg + 2.02, T.gate, { cols: 1, rows: [0.5, 0.5] });
  // the shed against it: dark boards, a door, a roof falling away from the house
  const shed = house.parts[2], SR = outwardRing(shed.ring), Q = wallFacing(shed.ring, -1, 0), lid = (x, z) => shed.top + 0.16 - 0.17 * inFrame(Q, x, z)[1];
  for (let i = 0; i < SR.length; i++) {
    const F = wallFrame(SR[i], SR[(i + 1) % SR.length]), t = (s) => lid(...onWall(F, s, -0.01)) - 0.08;
    B.quad('walls', at(F, 0, 0, base), at(F, F.len, 0, base), at(F, F.len, 0, t(F.len)), at(F, 0, 0, t(0)), skin.logs([0, F.len], [base, base, t(F.len), t(0)]), { colour: T.darkLog });
  }
  const eave = insetRing(shed.ring, -0.28);
  level(B, eave, lid, { bucket: 'roof' });
  level(B, eave, (x, z) => lid(x, z) - 0.09, { up: false, colour: T.soffit });
  for (let i = 0; i < eave.length; i++) beam(B, [eave[i][0], lid(...eave[i]) + 0.01, eave[i][1]], [eave[(i + 1) % eave.length][0], lid(...eave[(i + 1) % eave.length]) + 0.01, eave[(i + 1) % eave.length][1]], 0.05, 0.14, T.darkLog, { ends: false });
  const qg = groundHeight(...onWall(Q, Q.len / 2, 0.4)) + 0.05;
  panelledLeaf(B, Q, Q.len / 2 - 0.6, Q.len / 2 + 0.6, qg, qg + 1.75, T.deck, { cols: 3, rows: [1], gap: 0.05 });

  // --- The gable to the crossing: the garage's gates under the logs, a band of windows and three more on the first floor, the
  // balcony with its two doors on the second
  const El = shifted(E, 0.05), eg = (s) => groundHeight(...onWall(E, s, 0.6)) + 0.03;
  for (const [s0, s1, glow] of [[1.7, 5.3, [0.3, 0.05, 0.14]], [7.7, 11.6, [0.42, 0.16, 0.07]]]) garageGate(B, E, s0, s1, eg((s0 + s1) / 2), -2.2, glow);
  casement(B, El, { ...log, s: 2.35, w: 3.2, leaves: 4, y0: -1.05, y1: 0.14, hood: null });
  for (const [s, w] of [[6.75, 1.0], [9.25, 0.85], [11.75, 1.05]]) casement(B, El, { ...log, s, w, y0: -1.05, y1: 0.12 });
  for (const s of [1.65, 11.6]) casement(B, El, { ...log, s, w: 0.95, y0: 1.5, y1: 2.35, hood: null });
  for (const s of [4.3, 8.05]) casement(B, El, { ...log, s, w: 1.05, y0: 0.98, y1: 2.72, rails: [0.3, 0.7], sill: null });
  for (const s of [5.3, 10.5]) logEnds(E, s);
  const by = 0.9, b0 = 3.35, b1 = 9.85, bo = 1.15;
  piece(B, E, b0, b1, 0, bo, by - 0.16, by, T.darkLog, 'fetu');
  for (const s of [b0 + 0.3, (b0 + b1) / 2, b1 - 0.3]) bracket(B, E, s, bo - 0.1, by - 0.16, T.darkLog, { steps: 2 });
  for (const [a, b] of [[[b0, bo, by], [b1, bo, by]], [[b0, 0.05, by], [b0, bo, by]], [[b1, 0.05, by], [b1, bo, by]]]) boards(B, E, a, b, 0.92, [0.15, 0.08, 0.045]);

  // --- The south side over the terrace (half hidden in every photograph): a door and two windows
  const Sl = shifted(S, 0.05);
  casement(B, Sl, { ...log, s: 2.2, w: 1.1, y0: 0.05, y1: 1.2 });
  casement(B, Sl, { ...log, s: 7.4, w: 1.4, leaves: 3, y0: -1.4, y1: 0.9, sill: null });

  showroom(B, house, attic, skin);

  // --- The garden by the crossing: the bed behind its dry walls, the steps up along the house from the pavement
  const { chalet } = BEDS, K = sideSteps(chalet), V = streetWall(chalet), rim = (x, z) => chalet.y(...inFrame(chalet.F, x, z)) + 0.12;
  // (the bed in pieces round the steps' cut)
  const [e, o1] = chalet.ring[1], [w, o2] = chalet.ring[2], kerb = (s) => o1 + ((o2 - o1) * (s - e)) / (w - e), P = (s, o) => onWall(N, s, o), bed = (x, z) => chalet.y(...inFrame(chalet.F, x, z));
  level(B, [P(e, K.o1), P(e, o1), P(K.s0, kerb(K.s0)), P(K.s0, K.o1)], bed, { bucket: 'lawn' });
  level(B, [P(K.s0, 0), P(K.s0, kerb(K.s0)), P(w, o2), P(w, 0)], bed, { bucket: 'lawn' });
  dryWall(B, [V.a, onWall(V, V.len)], rim, { w: 0.4 });
  dryWall(B, [P(e, K.o1 + 0.02), P(e, o1)], rim, { w: 0.4 });
  dryWall(B, [P(w, o2), P(w, 0.05)], rim, { w: 0.4 });
  dryWall(B, [P(K.s0, K.o1 + 0.12), P(e, K.o1 + 0.12)], rim, { w: 0.24 });
  flight(B, N, K.s0, K.y0, K.s1, K.y1, K.o0, K.o1, { tread: T.stone, foot: () => K.y1 - 0.4 });
}

// The glazed porch on its white block in the street side, under a gable of its own with a cut valance; the outside stair along
// the wall up to it with its iron railing
function porch(B, house, N) {
  const { porch: P, stair: K } = BEDS.chalet, L = house.levels, y = L.porch, gd = BEDS.chalet.y(0, P.o) - 0.5, grey = -3.55;
  const o = P.o, m = (P.s0 + P.s1) / 2, eaves = 1.18, apex = 1.78, wood = T.darkLog;
  piece(B, N, P.s0, P.s1, 0, o, gd, grey, C.beigeFoot, 'fe');
  piece(B, N, P.s0, P.s1, 0, o, grey, y, C.white, 'fe');
  piece(B, N, P.s0 - 0.05, P.s1 + 0.05, 0, o + 0.05, y - 0.07, y, T.stone, 'fetu');
  // the parapet: turned balusters before dark boards, the brown board over them, a flower rail; four sashes of three panes
  const front = 1.0, sill = y + 1.1, head = 0.95;
  piece(B, N, P.s0, P.s1, 0, o - 0.08, y, eaves + 0.2, [0.03, 0.02, 0.015], 'fe');
  const n = 12;
  for (let i = 0; i < n; i++) {
    const s = P.s0 + 0.22 + ((P.s1 - P.s0 - 0.44) * (i + 0.5)) / n;
    for (const [f0, f1, h] of [[0, 0.16, 0.07], [0.16, 0.42, 0.04], [0.42, 0.7, 0.085], [0.7, 1, 0.05]]) piece(B, N, s - h, s + h, o - 0.08, o - 0.02, y + 0.06 + (front - 0.2) * f0, y + 0.06 + (front - 0.2) * f1, wood, 'fe');
  }
  piece(B, N, P.s0 - 0.03, P.s1 + 0.03, o - 0.08, o + 0.07, y + front - 0.14, sill, T.redRail, 'fetu');
  const sash = (F, a, b, cols, oo) => {
    const w = (b - a) / cols;
    pane(B, F, a, b, oo, sill, head, [0.4, 0.33, 0.24], 'trim');
    for (let i = 0; i < cols; i++) for (let k = 0; k < 3; k++) { const h = (head - sill) / 3; pane(B, F, a + w * i + 0.035, a + w * (i + 1) - 0.035, oo + 0.02, sill + h * k + 0.025, sill + h * (k + 1) - 0.02); }
  };
  sash(N, P.s0 + 0.14, P.s1 - 0.14, 4, o - 0.05);
  const side = wallFrame(onWall(N, P.s1, o), onWall(N, P.s1, 0));
  sash(side, 0.14, side.len - 0.05, 2, 0.02);
  // (to the stair the porch stands open: its door)
  const door = wallFrame(onWall(N, P.s0, 0), onWall(N, P.s0, o));
  piece(B, door, K.o0 - 0.05, K.o1 - 0.05, 0, 0.04, y, y + 2.0, T.casing, 'fet');
  pane(B, door, K.o0 + 0.1, K.o1 - 0.2, 0.06, y + 0.9, y + 1.85);
  for (const s of [P.s0 + 0.06, P.s1 - 0.06]) {
    piece(B, N, s - 0.08, s + 0.08, o - 0.14, o + 0.02, y, eaves + 0.05, wood, 'fe');
    piece(B, N, s - 0.11, s + 0.11, o - 0.16, o + 0.05, y + 1.35, y + 1.5, T.casing, 'fetu');
  }
  // its gable: the tie beam, the boards, the roof with its valance
  piece(B, N, P.s0 - 0.08, P.s1 + 0.08, o - 0.14, o + 0.03, head, eaves + 0.02, wood, 'fetu');
  B.tri('trim', at(N, P.s0, o - 0.06, eaves), at(N, P.s1, o - 0.06, eaves), at(N, m, o - 0.06, apex - 0.04), undefined, { colour: wood.map((v) => v * 1.3) });
  for (const d of [-1, 1]) for (const [c, r] of [[0.42, 0.14], [0.72, 0.09]]) { // (the wrought scrolls in it)
    let q = null;
    for (let k = 0; k <= 7; k++) { const a = (k / 7) * Math.PI * 1.6, p = at(N, m + d * (c + Math.cos(a) * r), o - 0.03, eaves + 0.16 + Math.sin(a) * r); if (q) beam(B, q, p, 0.02, 0.02, T.iron, { ends: false }); q = p; }
  }
  const over = 0.42, wide = (P.s1 - P.s0) / 2 + 0.36, drop = ((apex - eaves) * wide) / ((P.s1 - P.s0) / 2);
  for (const d of [-1, 1]) {
    const a = m, b = m + d * wide, y0 = apex + 0.06, y1 = y0 - drop;
    const q = d < 0 ? [[b, y1], [a, y0]] : [[a, y0], [b, y1]];
    B.quad('roof', at(N, q[0][0], o + over, q[0][1]), at(N, q[1][0], o + over, q[1][1]), at(N, q[1][0], 0.05, q[1][1]), at(N, q[0][0], 0.05, q[0][1]));
    B.quad('trim', at(N, q[1][0], o + over, q[1][1] - 0.07), at(N, q[0][0], o + over, q[0][1] - 0.07), at(N, q[0][0], 0.05, q[0][1] - 0.07), at(N, q[1][0], 0.05, q[1][1] - 0.07), undefined, { colour: T.soffit });
    // (the valance: a board with a wave cut into its lower edge)
    const steps = 9, line = (f) => q[0][1] + (q[1][1] - q[0][1]) * f, along = (f) => q[0][0] + (q[1][0] - q[0][0]) * f;
    for (let k = 0; k < steps; k++) {
      const f0 = k / steps, f1 = (k + 1) / steps, h0 = k % 2 ? 0.17 : 0.24, h1 = k % 2 ? 0.24 : 0.17, V = (f, dy) => at(N, along(f), o + over + 0.01, line(f) + dy);
      B.quad('trim', V(f0, -h0), V(f1, -h1), V(f1, 0.03), V(f0, 0.03), undefined, { colour: [0.13, 0.12, 0.105] });
    }
    beam(B, at(N, b, o + over + 0.05, y1 + 0.02), at(N, b, 0.05, y1 + 0.02), 0.1, 0.1, T.copper);
  }
  // the stair: solid steps with a stone tread on a white wall, the railing with a bar on every step
  const yf = BEDS.chalet.y(0, 1), steps = Math.round((y - yf) / 0.18), ds = (K.s0 - K.s1) / steps, dy = (y - yf) / steps;
  for (let i = 0; i < steps; i++) {
    const b = K.s0 - ds * i, a = b - ds, t = y - dy * (i + 1);
    piece(B, N, a, b, K.o0, K.o1, yf - 0.5, Math.max(yf - 0.45, Math.min(grey, t - 0.05)), C.beigeFoot, 'fe');
    if (t - 0.05 > grey) piece(B, N, a, b, K.o0, K.o1, grey, t - 0.05, C.white, 'fe');
    piece(B, N, a - 0.03, b, K.o0, K.o1 + 0.04, t - 0.05, t, T.stone, 'fetu');
    const s = (a + b) / 2;
    for (const q of [s - ds / 4, s + ds / 4]) piece(B, N, q - 0.011, q + 0.011, K.o1 - 0.05, K.o1 - 0.028, t, t + 0.9 + ((q - s) / ds) * dy, T.iron, 'fe');
  }
  const h0 = at(N, K.s0, K.o1 - 0.04, y + 0.92), h1 = at(N, K.s1, K.o1 - 0.04, yf + 0.92);
  beam(B, h0, h1, 0.05, 0.04, [0.3, 0.3, 0.3]);
  beam(B, [h0[0], h0[1] - 0.78, h0[2]], [h1[0], h1[1] - 0.78, h1[2]], 0.03, 0.03, T.iron);
  for (const [s, yy] of [[K.s0 - 0.03, y], [(K.s0 + K.s1) / 2, (y + yf) / 2], [K.s1 + 0.03, yf]]) piece(B, N, s - 0.022, s + 0.022, K.o1 - 0.062, K.o1 - 0.018, yy - 0.05, yy + 0.95, T.iron, 'fket');
}

// A gate of the garage: a brown frame, the sectional door in it with its row of panes, the bright blinds behind them
function garageGate(B, F, s0, s1, y0, y1, glow) {
  piece(B, F, s0 - 0.14, s1 + 0.14, 0, 0.09, y0, y1 + 0.16, T.gate, 'fet');
  pane(B, F, s0, s1, 0.1, y0, y1, [0.2, 0.12, 0.075], 'trim');
  const H = y1 - y0, n = 4, w = (s1 - s0) / n;
  for (let i = 0; i < n; i++) {
    pane(B, F, s0 + w * i + 0.05, s0 + w * (i + 1) - 0.05, 0.12, y0 + H * 0.46, y0 + H * 0.62);
    pane(B, F, s0 + w * i + 0.05, s0 + w * (i + 1) - 0.05, 0.12, y0 + H * 0.64, y0 + H * 0.8, glow, 'trim');
    pane(B, F, s0 + w * i + 0.05, s0 + w * (i + 1) - 0.05, 0.12, y0 + H * 0.82, y1 - 0.06, [0.24, 0.16, 0.11], 'trim');
  }
  for (const f of [0.15, 0.3, 0.44]) pane(B, F, s0, s1, 0.115, y0 + H * f - 0.015, y0 + H * f + 0.015, T.black, 'trim');
}

// The garage's showroom south of the house: white render, two bays of brown timber doors under the board with the lettering, a
// gate to the street; on its roof the terrace with its railing and the small house
function showroom(B, house, roof, skin) {
  const part = house.parts[1], R = outwardRing(part.ring), top = part.top, base = house.base, body = house.parts[0].ring;
  flatRoof(B, R, top);
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    B.quad('walls', at(F, 0, 0, base), at(F, F.len, 0, base), at(F, F.len, 0, top), at(F, 0, 0, top), skin.render([0, F.len], [base, base, top, top]), { colour: C.white });
    // (free of the house: an edge slab and the terrace's railing of dark boards)
    const free = (s) => !pointInRing(body, ...onWall(F, s, 0.2)) && !pointInRing(body, ...onWall(F, s, -0.2));
    let a = null;
    for (let s = 0; s <= F.len + 0.01; s += 0.25) {
      const f = free(Math.min(s, F.len));
      if (f && a === null) a = s;
      if ((!f || s + 0.25 > F.len + 0.01) && a !== null) {
        const b = f ? F.len : s - 0.25;
        if (b - a > 0.5) { piece(B, F, a, b, -0.05, 0.14, top - 0.06, top + 0.06, T.metal, 'ftu'); boards(B, F, [a, -0.05, top + 0.04], [b, -0.05, top + 0.04], 0.78, [0.07, 0.045, 0.03], { pitch: 0.2 }); }
        a = null;
      }
    }
  }
  const S = wallFacing(part.ring, 0, 1), E = wallFacing(part.ring, 1, 0), fa = top - 0.75;
  const bay = (F, s0, s1, g) => {
    piece(B, F, s0 - 0.1, s1 + 0.1, 0, 0.06, g, fa + 0.05, T.gate, 'fet');
    const n = Math.round((s1 - s0) / 0.95), w = (s1 - s0) / n;
    for (let i = 0; i < n; i++) {
      pane(B, F, s0 + w * i + 0.06, s0 + w * (i + 1) - 0.06, 0.08, g + 0.65, fa - 0.95);
      pane(B, F, s0 + w * i + 0.06, s0 + w * (i + 1) - 0.06, 0.08, fa - 0.88, fa - 0.06);
    }
  };
  const gs = Math.max(groundHeight(...onWall(S, 2, 0.5)), groundHeight(...onWall(S, 7, 0.5))) + 0.03;
  bay(S, 0.7, 3.9, gs);
  bay(S, 4.9, 8.7, gs);
  piece(B, S, 4.3, S.len - 0.05, 0, 0.12, fa + 0.1, top - 0.1, C.white, 'fetu');
  B.decal(S, 4.45, 8.95, 0.13, fa + 0.14, top - 0.14, 'garage');
  garageGate(B, E, 1.4, 4.4, groundHeight(...onWall(E, 3, 0.6)) + 0.03, -2.3, [0.1, 0.11, 0.12]);
  // the small house on the terrace: white under its brown roof, its gable to the south
  const Q = outwardRing(house.terraceHouse);
  for (let i = 0; i < Q.length; i++) {
    const F = wallFrame(Q[i], Q[(i + 1) % Q.length]), y = (s) => (roofY(roof, ...onWall(F, s, -0.02)) ?? 0) - 0.12, gable = Math.abs(F.n[1]) > 0.7;
    for (const [a, b] of gable ? [[0, F.len / 2], [F.len / 2, F.len]] : [[0, F.len]]) B.quad('walls', at(F, a, 0, top), at(F, b, 0, top), at(F, b, 0, y(b)), at(F, a, 0, y(a)), skin.render([a, b], [top, top, y(b), y(a)]), { colour: C.white });
    if (gable && F.n[1] > 0) casement(B, F, { s: F.len / 2, w: 2.2, y0: top + 0.1, y1: top + 1.55, leaves: 3, sash: T.casing, casing: T.casing });
  }
}
