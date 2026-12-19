import * as THREE from 'three/webgpu';
import { float, fract, hash, mix, smoothstep, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, worldNoise } from './building-kit.js';
import { FELINA, VIEWS, floorOf, namedWall, onWall, outwardRing, roofTop, roofUnder, sOf, toWorld, wallFrame } from './felina-data.js';

export { FELINA, VIEWS };

// The house Felina at Dischmastrasse 26 rebuilt by hand after the user's photographs (js/felina-data.js), standing in for
// the old house and its wing that the survey still has: the ground floor in light grey render, the two storeys over it in
// fresh larch boards (drawn by the boards' material from their uv: a course every 0.2 m), larch posts beside the windows
// and rails at the floors, the windows, French windows and doors as frames and panes before the walls, the French windows'
// slatted parapets, the balconies with their glass railings, the open corner loggias on their posts, the saddle roof on
// its purlins and braces with rafters under the eaves, copper gutters and downpipes, the dark chimneys, the shield on the
// east gable (a decal). Six meshes: the render, the boards, the roof, the trim (vertex colours), the glass and the shield.

excludeBuildings(FELINA.exclude);

const D = FELINA;
// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const RENDER = [0.33, 0.315, 0.29], LARCH = [0.44, 0.29, 0.15], ROOF = [0.1, 0.096, 0.092];
const C = {
  larch: [0.5, 0.33, 0.17], darkLarch: [0.3, 0.18, 0.08], soffit: [0.42, 0.27, 0.13], frame: [0.48, 0.31, 0.15],
  darkFrame: [0.07, 0.075, 0.08], sill: [0.2, 0.2, 0.2], copper: [0.32, 0.13, 0.06], chimney: [0.07, 0.07, 0.075],
  slab: [0.3, 0.3, 0.29], groove: [0.03, 0.03, 0.03], plinth: [0.2, 0.2, 0.19], glassRail: [0.2, 0.25, 0.27], metal: [0.12, 0.12, 0.13],
  door: [0.4, 0.25, 0.11], lightLarch: [0.6, 0.42, 0.23], mail: [0.25, 0.25, 0.26]
};
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof(ROOF, 0.85);
  M.trim = SIMPLE_SKINS.plain([1, 1, 1], 0.8, 0.02, { vertexColors: true });
  M.glass = SIMPLE_SKINS.glow([0.085, 0.1, 0.115], 0.08, 0.35, [1.0, 0.8, 0.56], 0.3);
  M.decal = decalMaterial(atlasTexture());
  if (QUALITY.simpleMaterials) {
    M.render = SIMPLE_SKINS.plain(RENDER, 0.9);
    M.boards = SIMPLE_SKINS.plain(LARCH, 0.85);
    return M;
  }
  // the render: a little weathering
  M.render = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
  M.render.colorNode = vec3(...RENDER).mul(mix(float(0.95), float(1.04), worldNoise(0.5)));
  // the boards: a course every 0.22 m up the wall (uv.y in metres), each board a shade of its own and cut every few
  // metres (uv.x), lit on its upper edge and in the shadow of the one over it at its lower edge (the overlap); the
  // shading broad enough to read from the street, the finest lines fading out with distance (no moiré)
  const fine = fade(14, 45), far = fade(45, 140);
  const U = uv().x, V = uv().y, course = V.div(0.22).floor(), fc = fract(V.div(0.22));
  const piece = U.add(hash(course.mul(7.1)).mul(5)).div(3.6).floor();
  const shade = hash(course.mul(17.3).add(piece.mul(3.7))).mul(0.42).add(0.78);
  const overlap = smoothstep(0.3, 0.0, fc).mul(0.24).add(smoothstep(0.82, 1.0, fc).mul(-0.1));
  const joint = smoothstep(0.035, 0.0, fc).mul(fine).mul(0.35);
  M.boards = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, metalness: 0 });
  M.boards.colorNode = vec3(...LARCH).mul(mix(float(1), shade, far)).mul(float(1).sub(overlap.mul(far))).mul(float(1).sub(joint))
    .mul(mix(float(0.94), float(1.05), worldNoise(0.3)));
  return M;
}

// --- The shield: one cell of a small canvas atlas ----------------------------------------------------------------------
const ATLAS_SIZE = [128, 128];
export const ATLAS = { shield: [0, 0, 90, 128] };
function atlasTexture() {
  const { canvas, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  // a dark grey shield, the name in a light script, DAVOS and the number under it
  cell('shield', (w, h) => {
    g.fillStyle = '#4a4c50';
    g.beginPath(); g.moveTo(w * 0.04, h * 0.02); g.lineTo(w * 0.96, h * 0.02); g.lineTo(w * 0.96, h * 0.55);
    g.quadraticCurveTo(w * 0.92, h * 0.85, w * 0.5, h * 0.99); g.quadraticCurveTo(w * 0.08, h * 0.85, w * 0.04, h * 0.55); g.closePath(); g.fill();
    g.fillStyle = '#d9d6cf'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `italic 400 ${Math.round(h * 0.2)}px 'Snell Roundhand', 'Brush Script MT', cursive`; g.fillText('Felina', w / 2, h * 0.3);
    g.font = `400 ${Math.round(h * 0.06)}px serif`; g.fillText('DAVOS', w / 2, h * 0.44);
    g.font = `400 ${Math.round(h * 0.17)}px serif`; g.fillText('26', w / 2, h * 0.68);
  });
  return canvasTexture(canvas);
}

// --- Geometry helpers --------------------------------------------------------------------------------------------------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A quad facing away from `centre` (its corners turned round if they face it) */
function quadOut(B, bucket, pts, centre, opt = {}) {
  const [a, b, c, d] = pts;
  const n = cross(sub(b, a), sub(d, a)), m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2];
  B.quad(bucket, ...(dot(n, sub(m, centre)) >= 0 ? [a, b, c, d] : [a, d, c, b]), undefined, opt);
}
/** A box in a wall's frame with only the faces that are seen: f front, e ends, t top, u underside, k back */
function pbox(B, F, s0, s1, o0, o1, y0, y1, colour, faces = 'fetu') {
  const P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; }, opt = { colour };
  if (faces.includes('f')) B.quad('trim', P(s0, o1, y0), P(s1, o1, y0), P(s1, o1, y1), P(s0, o1, y1), undefined, opt);
  if (faces.includes('k')) B.quad('trim', P(s1, o0, y0), P(s0, o0, y0), P(s0, o0, y1), P(s1, o0, y1), undefined, opt);
  if (faces.includes('e')) {
    B.quad('trim', P(s0, o0, y0), P(s0, o1, y0), P(s0, o1, y1), P(s0, o0, y1), undefined, opt);
    B.quad('trim', P(s1, o1, y0), P(s1, o0, y0), P(s1, o0, y1), P(s1, o1, y1), undefined, opt);
  }
  if (faces.includes('t')) B.quad('trim', P(s0, o1, y1), P(s1, o1, y1), P(s1, o0, y1), P(s0, o0, y1), undefined, opt);
  if (faces.includes('u')) B.quad('trim', P(s0, o0, y0), P(s1, o0, y0), P(s1, o1, y0), P(s0, o1, y0), undefined, opt);
}
/** A beam from p to q ([x, y, z]): `hw` half its width (level), `hh` half its height, into the trim */
function beam(B, p, q, hw, hh, colour) {
  const d = sub(q, p), L = Math.hypot(...d);
  if (L < 1e-3) return;
  const dn = d.map((v) => v / L);
  let side = [-dn[2], 0, dn[0]];
  const sl = Math.hypot(side[0], side[2]);
  side = sl < 1e-3 ? [1, 0, 0] : side.map((v) => v / sl);
  const up = cross(side, dn);
  const k = (o, sx, sy) => [o[0] + side[0] * sx * hw + up[0] * sy * hh, o[1] + side[1] * sx * hw + up[1] * sy * hh, o[2] + side[2] * sx * hw + up[2] * sy * hh];
  const centre = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], opt = { colour };
  const P = [k(p, -1, -1), k(p, 1, -1), k(p, 1, 1), k(p, -1, 1)], Q = [k(q, -1, -1), k(q, 1, -1), k(q, 1, 1), k(q, -1, 1)];
  for (let i = 0; i < 4; i++) quadOut(B, 'trim', [P[i], P[(i + 1) % 4], Q[(i + 1) % 4], Q[i]], centre, opt);
  quadOut(B, 'trim', Q, centre, opt);
}
/** The point (a, b) of the house's frame at height y */
const at3 = (a, b, y) => { const [x, z] = toWorld(a, b); return [x, y, z]; };

// --- The walls ---------------------------------------------------------------------------------------------------------
// One stretch of wall from s0 to s1, from y0 up to its tops ya (at s0) and yb (at s1): render under the first storey,
// boards over it; uv in metres (along it, up)
function wallPiece(B, F, s0, s1, y0, ya, yb) {
  const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  const split = (lo, hi, bucket) => {
    const a0 = Math.max(y0, lo), a1 = Math.min(ya, hi), b0 = Math.max(y0, lo), b1 = Math.min(yb, hi);
    if (a1 - a0 < 0.005 && b1 - b0 < 0.005) return;
    if (a1 - a0 < 0.005) { B.tri(bucket, P(s0, a0), P(s1, b0), P(s1, b1), [[s0, a0], [s1, b0], [s1, b1]]); return; }
    if (b1 - b0 < 0.005) { B.tri(bucket, P(s0, a0), P(s1, b0), P(s0, a1), [[s0, a0], [s1, b0], [s0, a1]]); return; }
    B.quad(bucket, P(s0, a0), P(s1, b0), P(s1, b1), P(s0, a1), [[s0, a0], [s1, b0], [s1, b1], [s0, a1]]);
  };
  split(-Infinity, D.f1, 'render');
  split(D.f1, Infinity, 'boards');
}
// the ground floor's walls (round the loggias) up to the second storey's floor, and the block's walls over them up to the
// roof: the gables up to the roof's underside (split at the ridge), the sides up to the eaves line
function buildWalls(B) {
  const R = outwardRing(D.ground);
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    if (F.len < 0.05) continue;
    wallPiece(B, F, 0, F.len, D.base, D.f2, D.f2);
    plinth(B, F);
  }
  for (const name of ['east', 'westUpper']) {
    const F = namedWall(name), mid = F.len / 2, top = (s) => roofUnder(F.start + s * F.dir) - 0.02;
    wallPiece(B, F, 0, mid, D.f2, top(0), top(mid));
    wallPiece(B, F, mid, F.len, D.f2, top(mid), top(F.len));
    // (the east gable's ground floor and first storey stand on the ground ring's east wall: only the upper part here)
  }
  for (const name of ['northUpper', 'southUpper']) {
    const F = namedWall(name);
    wallPiece(B, F, 0, F.len, D.f2, D.eaves, D.eaves);
  }
  // the loggias' ceilings: the second storey's floor over them, facing down
  for (const sgn of [1, -1]) {
    const L = D.loggia, y = D.f2 - 0.02;
    const pts = [[-D.a, sgn * L.b], [L.a, sgn * L.b], [L.a, sgn * D.b], [-D.a, sgn * D.b]].map(([a, b]) => at3(a, b, y));
    quadOut(B, 'trim', pts, at3(-6, sgn * 8.3, y + 1), { colour: C.soffit });
  }
}
// a plinth of darker render along a wall's foot, 0.25 m over the ground
function plinth(B, F) {
  const n = Math.max(1, Math.ceil(F.len / 2));
  for (let k = 0; k < n; k++) {
    const a = (F.len * k) / n, b = (F.len * (k + 1)) / n;
    const ga = groundHeight(...onWall(F, a, 0.3)) + 0.25, gb = groundHeight(...onWall(F, b, 0.3)) + 0.25;
    const P = (s, y) => { const [x, z] = onWall(F, s, 0.02); return [x, y, z]; };
    B.quad('trim', P(a, D.base), P(b, D.base), P(b, Math.max(gb, D.base + 0.2)), P(a, Math.max(ga, D.base + 0.2)), undefined, { colour: C.plinth });
  }
}

// The frame of the timber storeys: a larch rail at each floor and at the eaves line round the block, a dark groove under
// the first storey's rail (IMG_5219)
function buildRails(B) {
  for (const name of ['east', 'northUpper', 'westUpper', 'southUpper']) {
    const F = namedWall(name);
    for (const y of [D.f1, D.f2]) pbox(B, F, -0.05, F.len + 0.05, 0, 0.05, y - 0.02, y + 0.24, C.larch, 'fetu');
    pbox(B, F, -0.02, F.len + 0.02, 0, 0.02, D.f1 - 0.09, D.f1 - 0.03, C.groove, 'f');
  }
}

// --- The openings ------------------------------------------------------------------------------------------------------
// A window, a French window, a door or a big pane on a wall: its frame round it (larch, the big panes' dark), its pane
// a little before the wall, a sill under the windows, a slatted parapet before the French windows, larch posts beside the
// openings of the timber storeys
function opening(B, O) {
  const F = namedWall(O.wall), s = sOf(F, O.c), h = O.w / 2, floor = floorOf(O.at), y0 = floor + O.y0, y1 = floor + O.y1;
  const dark = O.kind === 'big' || O.kind === 'glassDoor';
  const fc = dark ? C.darkFrame : C.frame, t = dark ? 0.07 : 0.13;
  const P = (q, y, o) => { const [x, z] = onWall(F, q, o); return [x, y, z]; };
  if (O.kind === 'door') {
    pbox(B, F, s - h - 0.1, s + h + 0.1, 0, 0.05, y0, y1 + 0.1, C.frame, 'fet');
    pbox(B, F, s - h, s + h, 0.05, 0.07, y0, y1, C.door, 'f');
    // (its boards: dark joints every 0.15 m)
    for (let q = s - h + 0.15; q < s + h - 0.05; q += 0.15) pbox(B, F, q - 0.01, q + 0.01, 0.07, 0.075, y0 + 0.02, y1 - 0.02, C.darkLarch, 'f');
    // a step before it, the letterboxes beside it
    pbox(B, F, s - h - 0.3, s + h + 0.3, 0, 0.6, D.base, D.gf + 0.02, C.slab, 'fet');
    return;
  }
  // the frame (four bars round the pane), the pane, a post down the middle of the wide ones
  pbox(B, F, s - h - t, s - h, 0, 0.07, y0 - t, y1 + t, fc, 'fe');
  pbox(B, F, s + h, s + h + t, 0, 0.07, y0 - t, y1 + t, fc, 'fe');
  pbox(B, F, s - h, s + h, 0, 0.07, y1, y1 + t, fc, 'fu');
  pbox(B, F, s - h, s + h, 0, 0.07, y0 - t, y0, fc, 'ft');
  B.quad('glass', P(s - h, y0, 0.02), P(s + h, y0, 0.02), P(s + h, y1, 0.02), P(s - h, y1, 0.02));
  if (O.w > 1.0) {
    const n = Math.round(O.w / (dark ? 1.3 : 0.9));
    for (let k = 1; k < n; k++) { const q = s - h + (O.w * k) / n; pbox(B, F, q - 0.03, q + 0.03, 0.02, 0.06, y0, y1, fc, 'fe'); }
  }
  if (O.kind === 'window' && O.y0 > 0.3) pbox(B, F, s - h - 0.12, s + h + 0.12, 0, 0.14, y0 - t - 0.05, y0 - t, C.sill, 'ft');
  // the French windows' parapet: five larch slats from the floor to a metre, before the window, a little wider
  if (O.kind === 'french') {
    for (let k = 0; k < 6; k++) {
      const yb = floor + 0.1 + k * 0.17;
      pbox(B, F, s - h - 0.12, s + h + 0.12, 0.12, 0.2, yb, yb + 0.12, k % 2 ? C.larch : C.lightLarch, 'ftu');
    }
    pbox(B, F, s - h - 0.14, s - h - 0.06, 0.02, 0.21, floor + 0.06, floor + 1.12, C.larch, 'fet');
    pbox(B, F, s + h + 0.06, s + h + 0.14, 0.02, 0.21, floor + 0.06, floor + 1.12, C.larch, 'fet');
  }
  // the larch posts beside the openings of the timber storeys, floor to floor (not in the gable's apex)
  if (O.at !== 'ground' && O.y0 < 1 && !O.wall.startsWith('loggia')) {
    const top = O.at === 'f1' ? D.f2 - 0.02 : Math.min(floor + 2.6, roofUnder(F.axis === 'b' ? Math.abs(O.c) + h + 0.3 : D.b) - 0.05);
    for (const q of [s - h - t - 0.2, s + h + t]) pbox(B, F, q, q + 0.2, 0, 0.04, floor + 0.22, top, C.larch, 'fe');
  }
}

// A balcony: its larch slab, struts under it, a glass railing in a dark frame with a larch handrail round its free sides
function balcony(B, Bl) {
  const F = namedWall(Bl.wall), s0 = Math.min(sOf(F, Bl.c0), sOf(F, Bl.c1)), s1 = Math.max(sOf(F, Bl.c0), sOf(F, Bl.c1));
  const y = floorOf(Bl.at), d = Bl.depth;
  pbox(B, F, s0, s1, 0, d, y - 0.25, y, C.larch, 'fetu');
  const sides = [
    { G: F, a: s0, b: s1, o: d },
    { G: wallFrame(onWall(F, s0, 0), onWall(F, s0, d)), a: 0.05, b: d, o: 0 },
    { G: wallFrame(onWall(F, s1, d), onWall(F, s1, 0)), a: 0, b: d - 0.05, o: 0 }
  ];
  for (const { G, a, b, o } of sides) {
    const P = (q, yy) => { const [x, z] = onWall(G, q, o - 0.03); return [x, yy, z]; };
    B.quad('trim', P(a, y + 0.05), P(b, y + 0.05), P(b, y + 0.95), P(a, y + 0.95), undefined, { colour: C.glassRail });
    pbox(B, G, a - 0.03, b + 0.03, o - 0.08, o + 0.02, y + 0.95, y + 1.05, C.larch, 'fetu');
    for (const q of [a, b]) pbox(B, G, q - 0.03, q + 0.03, o - 0.06, o, y, y + 0.95, C.metal, 'fe');
  }
  // two struts under it, from the wall a metre lower out to its front
  for (const q of [s0 + 0.3, s1 - 0.3]) {
    const p = onWall(F, q, 0.05), r = onWall(F, q, d * 0.85);
    beam(B, [p[0], y - 1.2, p[1]], [r[0], y - 0.26, r[1]], 0.06, 0.07, C.larch);
  }
}

// The loggias: their posts at the open corners, the first storey's floor in them with a glass railing on its open sides
function loggias(B) {
  const L = D.loggia;
  for (const [a, b] of D.posts) {
    const sgn = Math.sign(b), [x, z] = toWorld(a + 0.13, b - sgn * 0.13), F = wallFrame([x - 0.13, z], [x + 0.13, z]);
    pbox(B, F, 0, 0.26, -0.13, 0.13, D.base, D.f2 - 0.01, C.larch, 'fke');
    // the floor of the first storey's loggia: a slab, the glass railing along its two open sides
    const y = D.f1, ring = [[-D.a, sgn * L.b], [L.a, sgn * L.b], [L.a, sgn * D.b], [-D.a, sgn * D.b]].map(([p, q]) => at3(p, q, y));
    quadOut(B, 'trim', ring, at3(-6, sgn * 8.3, y - 2), { colour: C.slab });
    const front = wallFrame(...(sgn > 0 ? [toWorld(L.a, D.b), toWorld(-D.a, D.b)] : [toWorld(-D.a, -D.b), toWorld(L.a, -D.b)]));
    const side = wallFrame(...(sgn > 0 ? [toWorld(-D.a, D.b), toWorld(-D.a, L.b)] : [toWorld(-D.a, -L.b), toWorld(-D.a, -D.b)]));
    for (const G of [front, side]) {
      pbox(B, G, 0, G.len, -0.2, 0, y - 0.25, y, C.larch, 'fu');
      const P = (q, yy) => { const [x2, z2] = onWall(G, q, -0.05); return [x2, yy, z2]; };
      B.quad('trim', P(0.1, y + 0.05), P(G.len - 0.1, y + 0.05), P(G.len - 0.1, y + 0.95), P(0.1, y + 0.95), undefined, { colour: C.glassRail });
      pbox(B, G, 0, G.len, -0.1, 0, y + 0.95, y + 1.05, C.larch, 'ft');
    }
  }
}

// --- The roof ----------------------------------------------------------------------------------------------------------
// Its two planes over the eaves and verges, the soffit of larch boards under them, larch boards round its edges, a copper
// gutter along the eaves and downpipes at the corners, the purlins under the verges with their braces, rafters under the
// eaves, the ridge's cap, the chimneys
function buildRoof(B) {
  const R = D.roof, a0 = -D.a - R.vergeOut, a1 = D.a + R.vergeOut, bE = D.b + R.eavesOut;
  const top = (a, b) => at3(a, b, roofTop(b)), under = (a, b) => at3(a, b, roofUnder(b));
  for (const sgn of [1, -1]) {
    quadOut(B, 'roof', [top(a0, 0), top(a1, 0), top(a1, sgn * bE), top(a0, sgn * bE)], at3(0, 0, -20));
    quadOut(B, 'trim', [under(a0, 0), under(a1, 0), under(a1, sgn * bE), under(a0, sgn * bE)], at3(0, 0, 30), { colour: C.soffit });
    // the verges' boards (the gables) and the eaves' fascia
    // (the verges' boards deep: 0.35 m under the roof's underside, IMG_5219)
    const deep = (a, b) => at3(a, b, roofUnder(b) - 0.35);
    for (const a of [a0, a1]) {
      quadOut(B, 'trim', [top(a, 0), top(a, sgn * bE), deep(a, sgn * bE), deep(a, 0)], at3(0, 0, roofUnder(5)), { colour: C.larch });
      const ai = a - Math.sign(a) * 0.08;
      quadOut(B, 'trim', [under(ai, 0), under(ai, sgn * bE), deep(ai, sgn * bE), deep(ai, 0)], at3(a * 3, 0, roofUnder(5)), { colour: C.soffit });
      quadOut(B, 'trim', [deep(a, 0), deep(a, sgn * bE), deep(ai, sgn * bE), deep(ai, 0)], at3(0, 0, roofUnder(0) + 5), { colour: C.larch });
    }
    quadOut(B, 'trim', [top(a0, sgn * bE), top(a1, sgn * bE), under(a1, sgn * bE), under(a0, sgn * bE)], at3(0, 0, roofUnder(5)), { colour: C.larch });
    // the gutter: a copper half-round (a box) along the eaves
    const g0 = toWorld(a0 + 0.1, sgn * (bE + 0.08)), g1 = toWorld(a1 - 0.1, sgn * (bE + 0.08)), yg = roofUnder(bE) - 0.05;
    beam(B, [g0[0], yg, g0[1]], [g1[0], yg, g1[1]], 0.08, 0.07, C.copper);
    // the downpipes at the block's corners on the sides, from the gutter down to the ground
    for (const a of [D.a - 0.25, -D.a + 0.25]) {
      const [x, z] = toWorld(a, sgn * (D.b + 0.1)), [x2, z2] = toWorld(a, sgn * (bE + 0.05));
      beam(B, [x2, yg - 0.05, z2], [x, yg - 0.6, z], 0.045, 0.045, C.copper);
      beam(B, [x, yg - 0.6, z], [x, groundHeight(x, z) + 0.05, z], 0.045, 0.045, C.copper);
    }
    // rafters under the eaves, from the wall out to the fascia, every 0.9 m
    for (let a = a0 + 0.3; a < a1 - 0.2; a += 0.9) beam(B, under(a, sgn * (D.b - 0.05)), under(a, sgn * (bE - 0.05)), 0.06, 0.11, C.larch);
  }
  // the purlins: from inside the gables out to the verges' boards, under the roof; braces under them from the gables
  for (const b of D.purlins) {
    for (const [aw, ao] of [[D.a - 0.3, a1 - 0.03], [-D.a + 0.3, a0 + 0.03]]) {
      // (heavy purlins, their ends through the verges' boards by 0.25 m)
      const y = roofUnder(b) - 0.22, out = ao + Math.sign(ao - aw) * 0.25;
      beam(B, at3(aw, b, y), at3(out, b, y), 0.13, 0.2, C.larch);
      if (Math.abs(b) > 0.1 && Math.abs(b) < D.b - 0.5) {
        const sg = Math.sign(ao - aw), wall = sg > 0 ? D.a : -D.a;
        beam(B, at3(wall + sg * 0.05, b, y - 1.5), at3(wall + sg * 1.3, b, y - 0.2), 0.09, 0.1, C.larch);
      }
    }
  }
  // the ridge's cap
  beam(B, at3(a0, 0, roofTop(0) + 0.04), at3(a1, 0, roofTop(0) + 0.04), 0.14, 0.06, ROOF.map((v) => v * 0.8));
  // the chimneys: dark stacks with a cap
  for (const [a, b, y] of D.chimneys) {
    const [x, z] = toWorld(a, b), F = wallFrame([x - 0.3, z], [x + 0.3, z]);
    pbox(B, F, 0, 0.6, -0.3, 0.3, roofTop(Math.abs(b) + 0.3) - 0.2, y, C.chimney, 'fket');
    pbox(B, F, -0.06, 0.66, -0.36, 0.36, y, y + 0.08, C.metal, 'fketu');
  }
}

/** A thin oriented box collider at world heights (js/buildings.js): its middle, half sizes, the long axis (cs, −sn) */
function obb(cx, cz, hx, hz, cs, sn, y0, y1) {
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}
/** The house's colliders (OpenStreetMap does not have it): a thin box along every wall at the ground, the loggias' posts */
export function colliders() {
  const out = [], R = outwardRing(D.ground);
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    if (F.len < 0.2) continue;
    const [cx, cz] = onWall(F, F.len / 2, -0.15);
    out.push(obb(cx, cz, F.len / 2, 0.15, F.u[0], -F.u[1], D.base, D.ridge));
  }
  for (const [a, b] of D.posts) {
    const [cx, cz] = toWorld(a + 0.13, b - Math.sign(b) * 0.13);
    out.push(obb(cx, cz, 0.15, 0.15, 1, 0, D.base, D.f2));
  }
  return out;
}

/**
 * Builds the house into `scene`. Returns { group, colliders }: the walls at the ground and the loggias' posts (the
 * balconies hang over the ground, the door's step stands within 0.6 m of its wall).
 */
export function buildFelina(scene) {
  const root = new THREE.Group();
  root.name = 'Felina';
  root.userData.terrain = 'absolute'; // its heights are the world's (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, name: 'Felina' }), M = materials();
  buildWalls(B);
  buildRails(B);
  for (const O of D.openings) opening(B, O);
  for (const Bl of D.balconies) balcony(B, Bl);
  loggias(B);
  buildRoof(B);
  // the letterboxes beside the house door, the shield on the east gable
  const E = namedWall('east'), sm = sOf(E, -3.6);
  pbox(B, E, sm - 0.4, sm + 0.4, 0, 0.25, D.gf + 0.9, D.gf + 1.5, C.mail, 'fetu');
  const S = D.shield, F = namedWall(S.wall), s = sOf(F, S.c), y = floorOf(S.at);
  B.decal(F, s - S.w / 2, s + S.w / 2, 0.05, y + S.y0, y + S.y1, 'shield');
  root.add(...B.meshes(M));
  scene.add(root);
  return { group: root, colliders: colliders() };
}
