import * as THREE from 'three/webgpu';
import { float, floor, fract, hash, mix, smoothstep, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, fade, flatRoof, worldNoise } from './building-kit.js';
import { ROOF_FRAME, STALL, VIEWS, bales, hallWalls, onWall, outwardRing, pointInRing, roofAt, roofCorners, roofPoint, wallFrame } from './duchli-stall-data.js';

export { STALL, VIEWS };

// The big stable at the Duchliweg's end rebuilt by hand after the user's photographs (js/duchli-stall-data.js), standing
// in for its surveyed batches: an open barn of weathered dark red-brown larch in upright boards (drawn by the boards'
// material from their uv: a board every 0.16 m, each its own shade), its eastern long side open at the foot (a dark
// stall behind posts, the feeding fence, two passages), the monopitch roof of the survey carried far out over the walls on
// braces, its fascia and soffit of boards and rows of solar panels on it, the low wings a shed of the same boards under a
// flat roof, the wrapped bales by its eastern side. OpenStreetMap's footprint keeps its walls for the player. Five meshes:
// the boards, the roof, the trim (vertex colours), the stall's dark and the bales.

excludeBuildings(STALL.exclude);

const D = STALL;
const LARCH = [0.17, 0.08, 0.04], ROOF = [0.12, 0.115, 0.11];
const C = {
  fascia: [0.24, 0.125, 0.065], soffit: [0.17, 0.09, 0.05], post: [0.22, 0.115, 0.06], brace: [0.25, 0.13, 0.07],
  panel: [0.025, 0.035, 0.07], panelFrame: [0.3, 0.3, 0.31], fence: [0.13, 0.135, 0.14], dark: [0.025, 0.022, 0.02],
  wingRoof: [0.14, 0.135, 0.13], door: [0.13, 0.07, 0.04]
};
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof(ROOF, 0.85);
  M.trim = SIMPLE_SKINS.plain([1, 1, 1], 0.85, 0.02, { vertexColors: true });
  M.dark = SIMPLE_SKINS.plain(C.dark, 0.95);
  M.bales = SIMPLE_SKINS.plain([0.6, 0.61, 0.58], 0.45);
  if (QUALITY.simpleMaterials) { M.boards = SIMPLE_SKINS.plain(LARCH, 0.9); return M; }
  // upright boards 0.16 m wide: each its own shade, a dark joint between them, the grain's streaks up them near by
  M.boards = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
  const near = fade(18, 60), far = fade(60, 160);
  const U = uv().x, V = uv().y, board = floor(U.div(0.16)), fb = fract(U.div(0.16));
  const shade = hash(board.mul(13.7)).mul(0.5).add(0.75);
  const joint = smoothstep(0.08, 0.0, fb).add(smoothstep(0.92, 1.0, fb)).mul(0.45).mul(far);
  const streak = hash(board.mul(3.1).add(floor(V.mul(1.3)).mul(0.71))).mul(0.16).mul(near);
  M.boards.colorNode = vec3(...LARCH).mul(mix(float(1), shade, far)).mul(float(1).sub(joint)).mul(float(1).add(streak).sub(0.08))
    .mul(mix(float(0.92), float(1.06), worldNoise(0.25)));
  return M;
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** A quad turned to face away from `centre` */
function quadOut(B, bucket, [a, b, c, d], centre, opt) {
  const n = cross(sub(b, a), sub(d, a)), m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2];
  if (n[0] * (m[0] - centre[0]) + n[1] * (m[1] - centre[1]) + n[2] * (m[2] - centre[2]) < 0) B.quad(bucket, d, c, b, a, undefined, opt);
  else B.quad(bucket, a, b, c, d, undefined, opt);
}
/** A beam of section 2hw × 2hh from p to q, its four sides and its far end */
function beam(B, p, q, hw, hh, colour) {
  const d = sub(q, p), L = Math.hypot(...d);
  if (L < 1e-3) return;
  const dn = d.map((v) => v / L);
  let side = [-dn[2], 0, dn[0]];
  const sl = Math.hypot(side[0], side[2]);
  side = sl < 1e-3 ? [1, 0, 0] : side.map((v) => v / sl);
  const up = cross(side, dn);
  const k = (o, sx, sy) => [0, 1, 2].map((i) => o[i] + side[i] * sx * hw + up[i] * sy * hh);
  const centre = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], opt = { colour };
  const P = [k(p, -1, -1), k(p, 1, -1), k(p, 1, 1), k(p, -1, 1)], Q = [k(q, -1, -1), k(q, 1, -1), k(q, 1, 1), k(q, -1, 1)];
  for (let i = 0; i < 4; i++) quadOut(B, 'trim', [P[i], P[(i + 1) % 4], Q[(i + 1) % 4], Q[i]], centre, opt);
  quadOut(B, 'trim', Q, centre, opt);
}
/** A box in a wall's frame with only the faces that are seen: f front, e ends, t top, u underside */
function pbox(B, F, s0, s1, o0, o1, y0, y1, colour, faces = 'fetu') {
  const P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; }, opt = { colour };
  if (faces.includes('f')) B.quad('trim', P(s0, o1, y0), P(s1, o1, y0), P(s1, o1, y1), P(s0, o1, y1), undefined, opt);
  if (faces.includes('e')) {
    B.quad('trim', P(s0, o0, y0), P(s0, o1, y0), P(s0, o1, y1), P(s0, o0, y1), undefined, opt);
    B.quad('trim', P(s1, o1, y0), P(s1, o0, y0), P(s1, o0, y1), P(s1, o1, y1), undefined, opt);
  }
  if (faces.includes('t')) B.quad('trim', P(s0, o1, y1), P(s1, o1, y1), P(s1, o0, y1), P(s0, o0, y1), undefined, opt);
  if (faces.includes('u')) B.quad('trim', P(s0, o0, y0), P(s1, o0, y0), P(s1, o1, y0), P(s0, o1, y0), undefined, opt);
}
/** A stretch of boards before a wall: s0–s1 along it, from y0 up to the roof's underside (or `top`) */
function boards(B, F, s0, s1, y0, top = null, o = 0) {
  const P = (s, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  const ya = top ?? roofAt(...onWall(F, s0)) - 0.3, yb = top ?? roofAt(...onWall(F, s1)) - 0.3;
  B.quad('boards', P(s0, y0), P(s1, y0), P(s1, yb), P(s0, ya), [[s0, y0], [s1, y0], [s1, yb], [s0, ya]]);
}

// the open eastern side: the boards over the opening, the dark stall behind it, posts, the feeding fence, the passages
function openSide(B, E) {
  const O = D.open, g = (s) => groundHeight(...onWall(E, s, 0.5));
  const gMin = Math.min(g(0), g(E.len / 2), g(E.len)), yTop = gMin + O.top;
  boards(B, E, 0, E.len, yTop);
  // (the boards' underside over the opening, the stall's back and its floor in the dark)
  const P = (s, o, y) => { const [x, z] = onWall(E, s, o); return [x, y, z]; };
  B.quad('dark', P(0, -O.depth, D.base), P(E.len, -O.depth, D.base), P(E.len, -O.depth, yTop), P(0, -O.depth, yTop));
  B.quad('dark', P(0, -O.depth, yTop), P(E.len, -O.depth, yTop), P(E.len, 0, yTop), P(0, 0, yTop));
  B.quad('dark', P(E.len, 0, yTop), P(E.len, -O.depth, yTop), P(E.len, -O.depth, D.base), P(E.len, 0, D.base));
  B.quad('dark', P(0, -O.depth, yTop), P(0, 0, yTop), P(0, 0, D.base), P(0, -O.depth, D.base));
  const n = Math.max(1, Math.round(E.len / O.bay)), bay = E.len / n;
  for (let k = 0; k <= n; k++) {
    const s = Math.min(E.len - 0.12, Math.max(0.12, k * bay));
    pbox(B, E, s - 0.12, s + 0.12, -0.24, 0, D.base, yTop, C.post, 'fe');
  }
  for (let k = 0; k < n; k++) {
    if (O.passages.includes(k)) continue;
    const a = k * bay + 0.2, b = (k + 1) * bay - 0.2, y = (s) => g(s);
    // (the fence's rails and its upright bars, the feeding gaps between them)
    for (const h of [0.45, 1.15]) pbox(B, E, a, b, -0.12, -0.04, y((a + b) / 2) + h, y((a + b) / 2) + h + 0.08, C.fence, 'fu');
    for (let s = a + 0.15; s < b - 0.05; s += 0.32) pbox(B, E, s - 0.025, s + 0.025, -0.11, -0.05, y(s) + 0.45, y(s) + 1.23, C.fence, 'f');
  }
}

function buildWalls(B) {
  for (const F of hallWalls()) {
    if (F.name === 'east') { openSide(B, F); continue; }
    // (the walls inside the wings: from the wings' roof up)
    const inWing = (s) => pointInRing(D.wing, ...onWall(F, s, 0.4)) && !pointInRing(D.hall, ...onWall(F, s, 0.4));
    const y0 = inWing(F.len / 2) ? D.wingTop - 0.1 : D.base;
    boards(B, F, 0, F.len, y0);
  }
  // the wings: boards round their outline where it is not the hall's, a flat roof with its fascia, a wide door
  const R = outwardRing(D.wing);
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    if (F.len < 0.3 || pointInRing(D.hall, ...onWall(F, F.len / 2, 0.4))) continue;
    boards(B, F, 0, F.len, D.base, D.wingTop);
    pbox(B, F, -0.3, F.len + 0.3, 0, 0.3, D.wingTop - 0.05, D.wingTop + 0.25, C.fascia, 'fu');
    if (F.len > 15) {
      const s = F.len * 0.4, gy = groundHeight(...onWall(F, s, 0.6));
      pbox(B, F, s - 1.6, s + 1.6, 0, 0.06, gy, gy + 3.4, C.door, 'f');
    }
  }
  flatRoof(B, R, D.wingTop + 0.25);
}

// the roof: its top over the survey's plane carried out over the walls, its soffit, the fascia round it, the solar panels,
// the braces and rafters under its eastern eaves
function buildRoof(B) {
  const K = roofCorners(), T = 0.28;
  const down = (p) => [p[0], p[1] - T, p[2]];
  B.quad('roof', K[0], K[3], K[2], K[1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  B.quad('trim', down(K[0]), down(K[1]), down(K[2]), down(K[3]), undefined, { colour: C.soffit });
  const mid = K.reduce((m, p) => m.map((v, i) => v + p[i] / 4), [0, 0, 0]);
  for (let i = 0; i < 4; i++) quadOut(B, 'trim', [K[i], K[(i + 1) % 4], down(K[(i + 1) % 4]), down(K[i])], mid, { colour: C.fascia });
  // (the panels: rows along the eaves, 1.7 m deep, clear of the roof's edges)
  const { length: L, width: W } = ROOF_FRAME, o = D.over;
  for (let b = -o.west + 0.6; b + 1.7 < W + o.east - 0.6; b += 1.85) {
    const pts = [[-o.ends + 0.6, b], [L + o.ends - 0.6, b], [L + o.ends - 0.6, b + 1.7], [-o.ends + 0.6, b + 1.7]]
      .map(([a, c]) => { const [x, z] = roofPoint(a, c); return [x, roofAt(x, z) + 0.12, z]; });
    B.quad('trim', pts[0], pts[3], pts[2], pts[1], undefined, { colour: C.panel });
    // (their frames' edge to the low side)
    B.quad('trim', [pts[0][0], pts[0][1] - 0.12, pts[0][2]], [pts[1][0], pts[1][1] - 0.12, pts[1][2]], pts[1], pts[0], undefined, { colour: C.panelFrame });
  }
  // the braces from the posts up to a purlin under the eaves, the rafters' heads over it
  const E = hallWalls().find((w) => w.name === 'east'), n = Math.max(1, Math.round(E.len / D.open.bay)), bay = E.len / n;
  const under = (s, out) => { const [x, z] = onWall(E, s, out); return [x, roofAt(x, z) - T - 0.02, z]; };
  const reach = o.east - 0.4;
  for (let k = 0; k <= n; k++) {
    const s = Math.min(E.len - 0.3, Math.max(0.3, k * bay)), top = under(s, reach);
    const [x, z] = onWall(E, s, 0.05);
    beam(B, [x, top[1] - 1.9, z], [top[0], top[1] - 0.25, top[2]], 0.09, 0.11, C.brace);
  }
  beam(B, (() => { const p = under(-0.6, reach); return [p[0], p[1] - 0.13, p[2]]; })(), (() => { const p = under(E.len + 0.6, reach); return [p[0], p[1] - 0.13, p[2]]; })(), 0.1, 0.13, C.brace);
  for (let s = 0.4; s < E.len; s += 1.1) beam(B, under(s, 0), under(s, o.east - 0.05), 0.05, 0.09, C.soffit);
}

// the wrapped bales: lying cylinders of eight sides in two rows and a layer over them
function buildBales(B) {
  const { list, axis } = bales(), r = D.bales.r, h = D.bales.len / 2, N = 8;
  for (const { c, layer } of list) {
    const y = groundHeight(c[0], c[1]) + r - 0.05 + layer * (2 * r - 0.12);
    const ring = (sgn) => Array.from({ length: N }, (_, i) => {
      const t = (i / N) * Math.PI * 2, side = [-axis[1], axis[0]];
      return [c[0] + axis[0] * h * sgn + side[0] * Math.cos(t) * r, y + Math.sin(t) * r, c[1] + axis[1] * h * sgn + side[1] * Math.cos(t) * r];
    });
    const A = ring(-1), Bk = ring(1), centre = [c[0], y, c[1]];
    for (let i = 0; i < N; i++) quadOut(B, 'bales', [A[i], A[(i + 1) % N], Bk[(i + 1) % N], Bk[i]], centre);
    for (const [P, sgn] of [[A, -1], [Bk, 1]]) {
      const m = [c[0] + axis[0] * h * sgn, y, c[1] + axis[1] * h * sgn];
      for (let i = 0; i < N; i++) {
        const n = cross(sub(P[i], m), sub(P[(i + 1) % N], m)), out = [axis[0] * sgn, 0, axis[1] * sgn];
        if (n[0] * out[0] + n[2] * out[2] > 0) B.tri('bales', m, P[i], P[(i + 1) % N]);
        else B.tri('bales', m, P[(i + 1) % N], P[i]);
      }
    }
  }
}

/** Builds the stable into `scene`: { group, colliders } (none: OpenStreetMap's footprint keeps its walls for the player) */
export function buildDuchliStall(scene) {
  const root = new THREE.Group();
  root.name = 'DuchliStall';
  root.userData.terrain = 'absolute'; // its heights are the world's (main.js placeOnTerrain leaves it be)
  const B = new Builder({ name: 'DuchliStall' }), M = materials();
  buildWalls(B);
  buildRoof(B);
  buildBales(B);
  root.add(...B.meshes(M));
  scene.add(root);
  return { group: root, colliders: [] };
}
