import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, floor, fract, hash, mix, smoothstep, step, uv, vec3, vertexColor } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, fade, flatRoof, litWindow, nightGlow, rectMask, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import {
  HERTI, KG, BAY, STOREY, TINT, SWUNG, LANGLAUFZENTRUM, balconyFloors, coveredHeight, floorFeet, hipRoof, kgFrame, kgOpenings, onWall, outlines,
  outwardRing, pointInRing, wallFrame, wallTops
} from './herti-data.js';

export { HERTI };

// The neighbours of the Langlaufzentrum rebuilt by hand (js/herti-data.js), standing in for their swissBUILDINGS3D
// volumes, which the streamed tiles drew as white boxes with the town houses' windows: the Kindergarten Herti in the
// centre's larch boards, its roof carried on posts over a deck before the glazed west front, a row of windows high under
// it; the two yellow Heimatstil houses on the Hertistrasse with their green shutters, stone plinths and deep eaves, the
// one west of the road under a hipped roof with a swung gable over its west front, the one east of it under its surveyed
// roof with the swung gable over the west cross gable, the balconies in dark green railings; the two blocks of flats east
// of the centre, pale pink and white, with their balconies in dark timber along the south and the roofs' slabs over the
// top ones. Seven meshes: two walls with punched windows (the yellow render with shutters, the blocks' render with
// roller blinds; each house's colour from its vertices), the larch, the flat roofs, the tiled roofs, the kindergarten's
// glass and the trim (one vertex-coloured mesh). No lettering: none of the photos shows any.

excludeBuildings(HERTI.exclude);
// (the player's walls on the surveyed walls, one outline per house, not on OSM's: js/landmarks.js)
for (const [osm, ring] of outlines()) SURVEYED_FOOTPRINTS.set(osm, [ring]);

// v of the punched walls: metres up the floors' grid scaled to STOREY, a floor's top at every multiple of it (the house's
// line at 40 of them); closed walls carry v − CLOSED
const UP = 40 * STOREY;
const CLOSED = 1000 * STOREY;
// A window in its storey (the reference grid's metres up from the floor's foot), its half width: the yellow houses'
// (a shutter beside it each side) and the blocks' (wider, the balconies' doors among them)
const YWIN = { lo: 0.9, hi: 2.4, half: 0.52, shutter: 0.46 };
const WWIN = { lo: 0.8, hi: 2.45, half: 0.72 };

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const LARCH = [0.34, 0.2, 0.095]; // (the centre's boards, js/langlaufzentrum.js)
const GREEN = [0.022, 0.075, 0.04];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.27, 0.27, 0.26], 0.9);
  M.tiles = SIMPLE_SKINS.snowRoof([0.12, 0.062, 0.045], 0.8);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the walls' colours from their vertices, a lit band per floor at night, js/landmark-buildings.js
    // SIMPLE_SKINS)
    const tinted = (m) => { m.vertexColors = true; return m; };
    M.yellow = tinted(SIMPLE_SKINS.windowed([1, 1, 1], STOREY, YWIN.lo / STOREY, YWIN.hi / STOREY, 0.9, 0.4, { bay: BAY, half: YWIN.half }));
    M.white = tinted(SIMPLE_SKINS.windowed([1, 1, 1], STOREY, WWIN.lo / STOREY, WWIN.hi / STOREY, 0.9, 0.4, { bay: BAY, half: WWIN.half }));
    M.larch = SIMPLE_SKINS.plain(LARCH, 0.85);
    M.glass = SIMPLE_SKINS.glow([0.05, 0.06, 0.07], 0.2, 0.3, [1.0, 0.78, 0.5], 0.3);
    return M;
  }
  const U = uv().x, V = uv().y;
  const near = fade(8, 28), mid = fade(40, 160), fine = fade(25, 80);
  const glow = nightGlow();
  const tint = vertexColor().rgb;
  // The yellow render: a white-painted frame round each window, a post and a transom, a sill, the green shutters folded
  // back each side (their louvres fading out with distance), a lace curtain in some
  {
    const W = YWIN;
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: W.half + W.shutter });
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: W.half, lo: W.lo, hi: W.hi, sill: { half: W.half + 0.07, lo: W.lo - 0.08, hi: W.lo } });
    const win = sunk.win;
    const bars = smoothstep(0.035, 0.02, abs(sunk.u)).max(smoothstep(0.035, 0.02, abs(sunk.v.sub(W.hi - 0.5)))).mul(near);
    const pane = sunk.rect(W.half - 0.08, W.lo + 0.08, W.hi - 0.08).mul(float(1).sub(bars)).mul(open);
    const shutter = rectMask(abs(bu).sub(W.half + 0.03 + W.shutter / 2), fv, W.shutter / 2, W.lo, W.hi).mul(open);
    const louvre = smoothstep(0.3, 0.5, abs(fract(fv.div(0.07)).sub(0.5))).mul(near).mul(0.45);
    const sill = sunk.flat(rect(W.half + 0.07, W.lo - 0.08, W.lo).mul(open).mul(fine));
    const stain = rect(W.half, W.lo - 0.7, W.lo - 0.08, 0.2).mul(open).mul(0.05);
    const wall = tint.mul(mix(float(0.92), float(1.06), worldNoise(0.3))).mul(float(1).sub(stain));
    const id = hash(bay.mul(41.3).add(storey.mul(77.1)).add(half.mul(9.7)));
    const lace = step(0.55, id).mul(pane).mul(near.mul(0.6).add(0.4));
    const glassC = mix(vec3(0.02, 0.026, 0.032), vec3(0.07, 0.09, 0.105), worldNoise(0.07));
    let c = mix(wall, vec3(0.62, 0.62, 0.6), sill);
    c = mix(c, vec3(0.64, 0.64, 0.62), win);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.34, 0.33, 0.3), lace.mul(0.55));
    c = mix(c, vec3(...GREEN).mul(float(1).sub(louvre)), shutter);
    sunk.finish(m, c, vec3(0.62, 0.62, 0.6), float(1).mul(fine));
    const shiny = pane.mul(float(1).sub(lace.mul(0.6)));
    m.roughnessNode = mix(float(0.92), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.5);
    m.emissiveNode = litWindow(bay, storey.add(half.mul(3.7)), 71, { share: 0.42, late: 0.1, tone: twoTones([1.0, 0.72, 0.42], [0.86, 0.9, 1.0], 0.85) })
      .mul(pane).mul(glow.mul(1.05));
    sunk.mirror(m, shiny, id);
    M.yellow = m;
  }
  // The blocks' render: a light frame round each window, the roller blind's box over it, the blind drawn some way down in
  // many, a sill
  {
    const W = WWIN;
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: W.half });
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: W.half, lo: W.lo, hi: W.hi });
    const win = sunk.win;
    const post = smoothstep(0.035, 0.02, abs(sunk.u)).mul(near);
    const pane = sunk.rect(W.half - 0.07, W.lo + 0.07, W.hi - 0.07).mul(float(1).sub(post)).mul(open);
    const box = rect(W.half + 0.04, W.hi, W.hi + 0.2).mul(open).mul(fine);
    const sill = rect(W.half + 0.06, W.lo - 0.07, W.lo).mul(open).mul(fine);
    const wall = tint.mul(mix(float(0.93), float(1.05), worldNoise(0.25))).mul(float(1).sub(smoothstep(0.03, 0.012, fv).mul(fine).mul(0.05)));
    const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(half.mul(13.1)));
    const drawn = step(0.45, id).mul(mix(float(0.3), float(1), step(0.85, id)));
    const blind = step(float(W.hi - 0.07).sub(drawn.mul(W.hi - W.lo - 0.14)), sunk.v).mul(pane);
    const slats = smoothstep(0.3, 0.5, abs(fract(fv.div(0.06)).sub(0.5))).mul(near).mul(0.25);
    const glassC = mix(vec3(0.02, 0.026, 0.032), vec3(0.07, 0.09, 0.105), worldNoise(0.07));
    let c = mix(wall, tint.mul(1.08).min(vec3(0.72)), sill.max(box));
    c = mix(c, tint.mul(1.1).min(vec3(0.72)), win);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.46, 0.44, 0.4).mul(float(1).sub(slats)), blind);
    sunk.finish(m, c);
    const shiny = pane.mul(float(1).sub(blind));
    m.roughnessNode = mix(float(0.92), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.5);
    m.emissiveNode = litWindow(bay, storey.add(half.mul(2.9)), 83, { share: 0.48, late: 0.12, tone: twoTones([1.0, 0.74, 0.45], [0.86, 0.9, 1.0], 0.8) })
      .mul(pane).mul(mix(float(1), float(0.35), blind)).mul(glow.mul(1.05));
    sunk.mirror(m, shiny, id);
    M.white = m;
  }
  // The larch: boards 15 cm wide, each a tone of its own, a dark joint between them (fading out with distance), greyer
  // patches over the wall, the boards darker towards the plinth (as the centre's)
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
    const Wb = 0.15;
    const board = floor(U.div(Wb));
    const tone = hash(board.mul(17.3).add(floor(V.div(2.9)).mul(5.1)));
    const joint = smoothstep(0.4, 0.5, abs(fract(U.div(Wb)).sub(0.5))).mul(near).mul(0.4);
    const grey = worldNoise(0.25).mul(0.35).mul(mid.mul(0.5).add(0.5));
    let c = vec3(...LARCH).mul(mix(float(1), tone.mul(0.22).add(0.89), near));
    c = mix(c, vec3(0.2, 0.17, 0.14), grey.mul(0.5));
    c = c.mul(float(1).sub(smoothstep(1.2, 0.0, V).mul(0.15))).mul(float(1).sub(joint));
    m.colorNode = c;
    M.larch = m;
  }
  // The kindergarten's panes: dark, the sky in them here and there; at night a faint glow behind most, a few lit (uv: the
  // window's number)
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.06, metalness: 0.6 });
    const n = floor(U);
    m.colorNode = mix(vec3(0.025, 0.032, 0.04), vec3(0.1, 0.13, 0.16), worldNoise(0.06).mul(hash(n.mul(7.7)).mul(0.6).add(0.4)));
    const lit = litWindow(n, floor(V), 47, { share: 0.2, late: 0.05, tone: twoTones([1.0, 0.76, 0.46], [0.9, 0.92, 1.0], 0.8) });
    m.emissiveNode = lit.add(vec3(0.05, 0.035, 0.02)).mul(nightGlow());
    M.glass = m;
  }
  return M;
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  frame: [0.64, 0.64, 0.62], pane: [0.03, 0.036, 0.044], green: GREEN, rail: [0.03, 0.065, 0.04], stone: [0.21, 0.205, 0.19],
  light: [0.44, 0.44, 0.42], slab: [0.55, 0.545, 0.52], soffit: [0.6, 0.6, 0.58], fascia: [0.13, 0.07, 0.035], cornice: [0.6, 0.58, 0.5],
  timber: [0.12, 0.062, 0.03], timberTop: [0.2, 0.11, 0.055], awning: [0.55, 0.47, 0.34], door: [0.2, 0.11, 0.05], handle: [0.5, 0.5, 0.5],
  step: [0.33, 0.33, 0.32], canopy: [0.58, 0.58, 0.56], larch: LARCH, larchSoffit: [0.36, 0.22, 0.11], larchFascia: [0.3, 0.175, 0.085],
  cap: [0.12, 0.12, 0.12], plinth: [0.06, 0.055, 0.05], kgFrame: [0.17, 0.095, 0.045], sill: [0.28, 0.28, 0.27], deck: [0.22, 0.13, 0.07],
  skirt: [0.14, 0.08, 0.045], post: [0.3, 0.18, 0.09], chimney: [0.5, 0.48, 0.44]
};

const P = (F, s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
const cross = (a, b, d) => {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// A quad (or a triangle) facing `dir`, whichever way its corners were given
function facing(B, bucket, pts, dir, uvs, opt = {}) {
  const n = cross(pts[0], pts[1], pts[pts.length - 1]);
  let p = pts, t = uvs;
  if (dot(n, dir) < 0) { p = [...pts].reverse(); t = uvs && [...uvs].reverse(); }
  if (p.length === 4) B.quad(bucket, p[0], p[1], p[2], p[3], t || [[0, 0], [1, 0], [1, 1], [0, 1]], opt);
  else B.tri(bucket, p[0], p[1], p[2], t || [[0, 0], [1, 0], [0, 1]], opt);
}

/** The highest and the lowest ground half a metre before a wall from s0 to s1 */
function groundAlong(F, s0 = 0, s1 = F.len, out = 0.5) {
  let hi = -Infinity, lo = Infinity;
  const n = Math.max(2, Math.ceil((s1 - s0) / 0.5));
  for (let i = 0; i <= n; i++) { const y = groundHeight(...onWall(F, s0 + ((s1 - s0) * i) / n, out)); hi = Math.max(hi, y); lo = Math.min(lo, y); }
  return { hi, lo };
}
/** How far the walls of an outline reach down: a metre under the lowest ground round it */
function baseOf(ring) {
  let lo = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    for (const t of [0, 0.5]) lo = Math.min(lo, groundHeight(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t));
  }
  return lo - 1;
}

/** A thin oriented box collider at world heights (js/buildings.js) along frame F: s0–s1 along it, o0–o1 out of it */
function wallBox(F, s0, s1, o0, o1, y0, y1) {
  const [x, z] = onWall(F, (s0 + s1) / 2, (o0 + o1) / 2), hx = (s1 - s0) / 2, hz = (o1 - o0) / 2, cs = F.u[0], sn = -F.u[1];
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: x - ex, maxX: x + ex, minZ: z - ez, maxZ: z + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx: x, cz: z, hx, hz, cs, sn } };
}

// --- The punched walls -------------------------------------------------------------------------------------------------------
// A stretch of wall from y0 to y1, s0 to s1 along F: its uv on the house's grid (u metres from the wall's middle, v up the
// floors) scaled to the material's reference grid
function wallQuad(B, h, F, s0, s1, y0, y1, windows) {
  if (y1 - y0 < 0.01 || s1 - s0 < 0.01) return;
  const mid = F.len / 2, kx = BAY / h.bay, ky = STOREY / h.storey;
  const v = (y) => (y - h.line) * ky + UP - (windows ? 0 : CLOSED);
  B.quad(h.skin, P(F, s0, 0, y0), P(F, s1, 0, y0), P(F, s1, 0, y1), P(F, s0, 0, y1),
    [[(s0 - mid) * kx, v(y0)], [(s1 - mid) * kx, v(y0)], [(s1 - mid) * kx, v(y1)], [(s0 - mid) * kx, v(y1)]],
    { half: windows ? mid * kx : 0, colour: TINT[h.tint] });
}
// A closed stretch from y0 up to the tops' polyline ([[s, y], …]): a trapezoid per piece, a triangle where one side has no
// height (the gables)
function wallUnderTops(B, h, F, tops, y0) {
  const mid = F.len / 2, kx = BAY / h.bay, ky = STOREY / h.storey;
  const v = (y) => (y - h.line) * ky + UP - CLOSED;
  const dir = [F.n[0], 0, F.n[1]], opt = { colour: TINT[h.tint] };
  for (let i = 0; i + 1 < tops.length; i++) {
    const [s0, t0] = tops[i], [s1, t1] = tops[i + 1];
    if (s1 - s0 < 1e-3) continue;
    const a = P(F, s0, 0, y0), b = P(F, s1, 0, y0), c = P(F, s1, 0, Math.max(y0, t1)), d = P(F, s0, 0, Math.max(y0, t0));
    const uva = [(s0 - mid) * kx, v(y0)], uvb = [(s1 - mid) * kx, v(y0)], uvc = [(s1 - mid) * kx, v(Math.max(y0, t1))], uvd = [(s0 - mid) * kx, v(Math.max(y0, t0))];
    const h0 = t0 - y0 > 0.01, h1 = t1 - y0 > 0.01;
    if (h0 && h1) facing(B, h.skin, [a, b, c, d], dir, [uva, uvb, uvc, uvd], opt);
    else if (h1) facing(B, h.skin, [a, b, c], dir, [uva, uvb, uvc], opt);
    else if (h0) facing(B, h.skin, [a, b, d], dir, [uva, uvb, uvd], opt);
  }
}

// A house's walls: from under the ground (or the top of what stands before them) a closed plinth up to the first floor
// whose windows clear the ground, the floors, the closed band and the gables above the floors' line up to the roof
function buildWalls(B, h) {
  const ring = outwardRing(h.ring), base = baseOf(ring), ky = STOREY / h.storey;
  const feet = floorFeet(h);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    const tops = wallTops(h, F), low = Math.min(...tops.map((t) => t[1]));
    const covered = coveredHeight(h, F);
    const foot = Math.max(base, covered - 0.1);
    if (foot >= low - 0.02) continue;
    const g = groundAlong(F), clear = Math.max(g.hi + 0.3, covered + 0.3, foot + 0.05);
    const windows = F.len >= 1.9;
    const first = windows ? (feet.find((f) => f + YWIN.lo / ky >= clear) ?? h.line) : h.line;
    wallQuad(B, h, F, 0, F.len, foot, Math.min(first, low), false);
    if (h.line > Math.max(first, foot)) wallQuad(B, h, F, 0, F.len, Math.max(first, foot), Math.min(h.line, low), true);
    const split = Math.max(Math.min(h.line, low), foot);
    if (low > split + 0.01) wallQuad(B, h, F, 0, F.len, split, low, false);
    wallUnderTops(B, h, F, tops, Math.max(low, foot));
    // the plinth: stone on the yellow houses up to the ground floor, a light band on the blocks
    if (covered < g.hi) {
      const top = h.plinth === 'stone' ? Math.max(h.foot, g.hi + 0.15) : g.hi + 0.3;
      B.box('trim', F, -0.04, F.len + 0.04, 0, 0.04, base, top, h.plinth === 'stone' ? C.stone : C.light);
    }
    // the cornice under the knee wall
    const K = h.cornice;
    if (K && K.y > foot) B.box('trim', F, -K.out, F.len + K.out, 0, K.out, K.y, K.y + K.h, C.cornice);
  }
}

// A window in the trim (the gables, the knee wall): its frame, the pane, the shutters folded back; `door` reaches its foot
function trimWindow(B, F, s, y0, y1, half, { shutters = true, out = 0, door = false } = {}) {
  B.box('trim', F, s - half - 0.07, s + half + 0.07, out, out + 0.04, y0 - 0.07, y1 + 0.07, C.frame);
  B.box('trim', F, s - half, s + half, out + 0.04, out + 0.06, y0, y1, door ? C.door : C.pane);
  if (!door) B.box('trim', F, s - 0.025, s + 0.025, out + 0.06, out + 0.075, y0, y1, C.frame);
  if (shutters) for (const d of [-1, 1]) {
    const s0 = s + d * (half + 0.1), s1 = s + d * (half + 0.1 + half * 0.95);
    B.box('trim', F, Math.min(s0, s1), Math.max(s0, s1), out + 0.02, out + 0.06, y0, y1, C.green);
  }
  if (!door) B.box('trim', F, s - half - 0.1, s + half + 0.1, out, out + 0.12, y0 - 0.13, y0 - 0.07, C.frame);
}

// --- The roofs -----------------------------------------------------------------------------------------------------------------
// A slab over a ring: its top (the flat roofs' bucket), the underside facing down, the fascia round its edge
function slab(B, ring, y0, y1, { top = 'roof', under = C.soffit, edge = C.slab, edges = null } = {}) {
  flatRoof(B, ring, y1, { bucket: top, colour: top === 'trim' ? edge : null });
  const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) {
    facing(B, 'trim', [ring[i], ring[j], ring[k]].map((q) => [q[0], y0, q[1]]), [0, -1, 0], null, { colour: under });
  }
  const r = outwardRing(ring);
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], F = wallFrame(a, b);
    if (F.len < 0.02 || (edges && !edges(F))) continue;
    facing(B, 'trim', [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], [F.n[0], 0, F.n[1]], null, { colour: edge });
  }
}

// The hipped roof: the two long slopes and the two hips from the eave's edge (the overhang out) to the ridge, its
// underside, the fascia round the eave
function buildHipRoof(B, h) {
  const R = hipRoof(h), { F, L, depth, edge, ov } = R, top = h.roof.ridge, t = h.roof.thick;
  const e = [P(F, -ov, ov, edge), P(F, L + ov, ov, edge), P(F, L + ov, -depth - ov, edge), P(F, -ov, -depth - ov, edge)];
  const r0 = P(F, R.ridge[0], -depth / 2, top), r1 = P(F, R.ridge[1], -depth / 2, top);
  const down = (p) => [p[0], p[1] - t, p[2]];
  const faces = [[e[0], e[1], r1, r0], [e[2], e[3], r0, r1], [e[3], e[0], r0], [e[1], e[2], r1]];
  for (const f of faces) {
    const n = cross(f[0], f[1], f[f.length - 1]), up = n[1] < 0 ? n.map((c) => -c) : n;
    const uvs = f.map((p) => [p[0], p[2]]);
    facing(B, 'tiles', f, up, f.length === 4 ? uvs : uvs.slice(0, 3));
    facing(B, 'trim', f.map(down), up.map((c) => -c), null, { colour: C.soffit });
  }
  for (let i = 0; i < 4; i++) {
    const a = e[i], b = e[(i + 1) % 4], mx = (a[0] + b[0]) / 2 - (r0[0] + r1[0]) / 2, mz = (a[2] + b[2]) / 2 - (r0[2] + r1[2]) / 2;
    facing(B, 'trim', [down(a), down(b), b, a], [mx, 0, mz], null, { colour: C.fascia });
  }
  // the chimneys: a plastered stack through the slope
  for (const c of h.chimneys || []) {
    const [x, z] = onWall(F, c.s, c.o), cf = { a: [x, z], u: F.u, n: F.n };
    B.box('trim', cf, -0.35, 0.35, -0.3, 0.3, top - 2.2, top + 0.9, C.chimney);
    B.box('trim', cf, -0.42, 0.42, -0.37, 0.37, top + 0.9, top + 1.02, C.stone);
  }
}

// The surveyed roof: its triangles facing up, the underside `thick` lower, a fascia on its edges (the edges no other
// triangle shares)
function buildSurveyRoof(B, h) {
  const { tris, thick } = h.roof;
  const key = (p) => `${p[0].toFixed(2)},${p[2].toFixed(2)}`;
  const count = new Map();
  for (const t of tris) for (let i = 0; i < 3; i++) {
    const k = [key(t[i]), key(t[(i + 1) % 3])].sort().join('|');
    count.set(k, (count.get(k) || 0) + 1);
  }
  for (const t of tris) {
    const n = cross(t[0], t[1], t[2]), up = n[1] < 0 ? n.map((c) => -c) : n;
    facing(B, 'tiles', t, up, t.map((p) => [p[0], p[2]]));
    facing(B, 'trim', t.map((p) => [p[0], p[1] - thick, p[2]]), up.map((c) => -c), null, { colour: C.soffit });
    for (let i = 0; i < 3; i++) {
      const a = t[i], b = t[(i + 1) % 3], c = t[(i + 2) % 3];
      if (count.get([key(a), key(b)].sort().join('|')) !== 1) continue;
      // (outward: away from the triangle's third corner, across the edge)
      const ex = b[0] - a[0], ez = b[2] - a[2], l = Math.hypot(ex, ez) || 1;
      let nx = -ez / l, nz = ex / l;
      if (nx * (c[0] - a[0]) + nz * (c[2] - a[2]) > 0) { nx = -nx; nz = -nz; }
      facing(B, 'trim', [[a[0], a[1] - thick - 0.02, a[2]], [b[0], b[1] - thick - 0.02, b[2]], b, a], [nx, 0, nz], null, { colour: C.fascia });
    }
  }
}

// A swung gable on wall F: the bell's plate over `base` (closed render), the roof swept back from its curve into the
// main roof, the dark bargeboard along it; its windows and balcony
function buildSwungGable(B, h, gb, colliders) {
  const F = wallFrame(gb.a, gb.b), sc = F.len * gb.at, base = gb.base;
  const curve = SWUNG.map(([x, k]) => [sc + x * gb.half, base + k * gb.rise]);
  const mid = F.len / 2, kx = BAY / h.bay, ky = STOREY / h.storey;
  const v = (y) => (y - h.line) * ky + UP - CLOSED, opt = { colour: TINT[h.tint] };
  const dir = [F.n[0], 0, F.n[1]], foot = [sc, base];
  for (let i = 0; i + 1 < curve.length; i++) {
    const pts = [foot, curve[i], curve[i + 1]];
    facing(B, h.skin, pts.map(([s, y]) => P(F, s, 0, y)), dir, pts.map(([s, y]) => [(s - mid) * kx, v(y)]), opt);
  }
  // the swept roof: each piece of the curve run back horizontally until the main roof (rising `behind` a metre) covers it
  const ov = 0.35;
  for (let i = 0; i + 1 < curve.length; i++) {
    const [s0, y0] = curve[i], [s1, y1] = curve[i + 1];
    const back = Math.min(gb.maxBack, (Math.max(y0, y1) - base) / gb.behind + 0.45);
    const side = (s0 + s1) / 2 > sc ? 1 : -1;
    const up = [F.u[0] * side * 0.6 + F.n[0] * 0, 1, F.u[1] * side * 0.6];
    const pts = [P(F, s0, ov, y0), P(F, s1, ov, y1), P(F, s1, -back, y1), P(F, s0, -back, y0)];
    facing(B, 'tiles', pts, up, pts.map((p) => [p[0], p[2]]));
    // the bargeboard before its edge
    facing(B, 'trim', [P(F, s0, ov + 0.04, y0 - 0.24), P(F, s1, ov + 0.04, y1 - 0.24), P(F, s1, ov + 0.04, y1 + 0.02), P(F, s0, ov + 0.04, y0 + 0.02)], dir, null, { colour: C.fascia });
    facing(B, 'trim', [P(F, s0, 0, y0 - 0.24), P(F, s1, 0, y1 - 0.24), P(F, s1, ov + 0.04, y1 - 0.24), P(F, s0, ov + 0.04, y0 - 0.24)], [0, -1, 0], null, { colour: C.soffit });
  }
  for (const w of gb.windows || []) trimWindow(B, F, sc + w.s, base + w.y0, base + w.y1, w.half, { door: !!w.door, shutters: !w.door });
  const Bc = gb.balcony;
  if (Bc) {
    const y = base + Bc.y;
    B.box('trim', F, sc - Bc.half, sc + Bc.half, 0, Bc.out, y - 0.2, y, C.slab, { top: 'trim' });
    B.box('trim', F, sc - Bc.half, sc + Bc.half, Bc.out - 0.06, Bc.out, y, y + 0.9, C.rail);
    for (const s of [sc - Bc.half, sc + Bc.half - 0.06]) B.box('trim', F, s, s + 0.06, 0, Bc.out, y, y + 0.9, C.rail);
    // (corbels under it)
    for (const s of [sc - Bc.half + 0.25, sc + Bc.half - 0.25]) B.box('trim', F, s - 0.08, s + 0.08, 0, Bc.out - 0.1, y - 0.6, y - 0.2, C.fascia);
  }
}

// The cross gable's front and its cheeks (the house east of the road)
function buildCrossGable(B, h) {
  const G = h.crossGable, F = wallFrame(G.a, G.b);
  wallQuad(B, h, F, 0, F.len, G.y0, G.y1, false);
  const opt = { colour: TINT[h.tint] };
  for (const [front, back] of [[G.a, G.backA], [G.b, G.backB]]) {
    const pts = [[front[0], G.y0, front[1]], [front[0], G.y1, front[1]], [back[0], G.y1, back[1]]];
    const n = cross(pts[0], pts[1], pts[2]), sx = front[0] - (G.a[0] + G.b[0]) / 2, sz = front[1] - (G.a[1] + G.b[1]) / 2;
    facing(B, h.skin, pts, n[0] * sx + n[2] * sz >= 0 ? n : n.map((c) => -c), [[0, -CLOSED], [0, -CLOSED], [1, -CLOSED]], opt);
  }
  // its row of attic windows and the eave's soffit under its front's foot
  const n = Math.max(1, Math.round(F.len / 2.6));
  for (let k = 0; k < n; k++) trimWindow(B, F, (F.len * (k + 0.5)) / n, G.y0 + 0.35, G.y1 - 0.25, 0.36);
  B.box('trim', F, 0, F.len, 0, 0.06, G.y0 - 0.25, G.y0, C.fascia);
}

// The balconies: a slab at each floor, the rail on its edge and its free ends (dark green bars on the yellow houses, dark
// timber boards on the blocks), the awning's rolled case under the slab over it
function buildBalconies(B, h) {
  for (const bal of h.balconies || []) {
    const F = wallFrame(bal.a, bal.b);
    const g = groundAlong(F, Math.max(0, bal.from), Math.min(F.len, bal.to), bal.out);
    const under = Math.max(g.hi, coveredHeight(h, F, bal.out / 2));
    const floors = balconyFloors(h, bal, under);
    const s0 = bal.from, s1 = bal.to, r1 = bal.railTo ?? s1, out = bal.out, open = bal.open || [];
    const timber = bal.rail === 'timber', rail = timber ? C.timber : C.rail, hgt = timber ? 1.05 : 1.0;
    for (const y of floors) {
      B.box('trim', F, s0, s1, 0, out, y - 0.2, y, C.slab, { top: 'trim' });
      B.box('trim', F, s0, r1, out - 0.07, out, y, y + hgt, rail);
      if (timber) B.box('trim', F, s0 - 0.02, r1 + 0.02, out - 0.09, out + 0.02, y + hgt, y + hgt + 0.06, C.timberTop);
      else for (let s = s0 + 0.03; s <= r1; s += Math.max(0.6, (r1 - s0) / Math.round((r1 - s0) / 0.9))) B.box('trim', F, s - 0.03, s + 0.03, out - 0.1, out + 0.01, y, y + hgt + 0.04, rail);
      if (!open.includes('from')) B.box('trim', F, s0, s0 + 0.07, 0, out, y, y + hgt, rail);
      if (!open.includes('to')) B.box('trim', F, s1 - 0.07, s1, 0, out, y, y + hgt, rail);
      if (bal.awnings) B.box('trim', F, s0 + 0.1, s1 - 0.1, 0.04, 0.3, y + h.storey - 0.5, y + h.storey - 0.25, C.awning);
    }
  }
}

// The doors: the leaf in its frame, a step, a small canopy over it
function buildDoors(B, h) {
  for (const d of h.doors || []) {
    const F = wallFrame(d.a, d.b), s = F.len * d.at, g = groundAlong(F, s - d.half, s + d.half, 0.6);
    const y0 = Math.max(g.hi + 0.15, h.skin === 'yellow' ? Math.min(h.foot, g.hi + 0.6) : g.hi + 0.15);
    B.box('trim', F, s - d.half - 0.1, s + d.half + 0.1, 0, 0.05, y0, y0 + d.h + 0.1, h.skin === 'yellow' ? C.frame : C.light);
    B.box('trim', F, s - d.half, s + d.half, 0.05, 0.08, y0, y0 + d.h, C.door);
    B.box('trim', F, s + d.half - 0.2, s + d.half - 0.12, 0.08, 0.14, y0 + 0.95, y0 + 1.15, C.handle);
    // the steps up to it
    const n = Math.max(1, Math.round((y0 - g.lo) / 0.18));
    for (let k = 0; k < n; k++) B.box('trim', F, s - d.half - 0.3, s + d.half + 0.3, 0, 0.35 * (n - k), g.lo - 0.3 + 0, y0 - ((y0 - g.lo) * k) / n, C.step);
    if (d.canopy) B.box('trim', F, s - d.half - 0.5, s + d.half + 0.5, 0, 1.1, y0 + d.h + 0.35, y0 + d.h + 0.5, C.canopy, { top: 'trim' });
  }
}

// The knee wall's small windows (the house west of the road): along every wall, in the house's bays
function buildAttic(B, h) {
  const A = h.attic;
  if (!A) return;
  const ring = outwardRing(h.ring);
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]), mid = F.len / 2;
    for (let k = -10; k <= 10; k++) {
      const s = mid + k * h.bay;
      if (Math.abs(k * h.bay) + A.half + 1.0 > mid) continue;
      trimWindow(B, F, s, A.y0, A.y1, A.half);
    }
  }
}

function buildHouse(B, h, colliders) {
  buildWalls(B, h);
  if (h.roof.kind === 'hip') buildHipRoof(B, h);
  else if (h.roof.kind === 'survey') buildSurveyRoof(B, h);
  else slab(B, h.roof.ring, h.top - h.roof.thick, h.top);
  if (h.crossGable) buildCrossGable(B, h);
  for (const gb of h.gables || []) buildSwungGable(B, h, gb, colliders);
  for (const w of h.gableWindows || []) trimWindow(B, wallFrame(w.a, w.b), w.s, w.y0, w.y1, w.half);
  buildAttic(B, h);
  buildBalconies(B, h);
  buildDoors(B, h);
}

// --- The kindergarten ----------------------------------------------------------------------------------------------------------
/** The deck's boards: 10 cm over the highest ground under it and the centre's deck beside it (js/langlaufzentrum.js) */
export function kgDeckTop() {
  let hi = KG.floor + KG.deck.lift - 0.1;
  for (const ring of [KG.deck.ring, LANGLAUFZENTRUM.deck.ring]) {
    const xs = ring.map((q) => q[0]), zs = ring.map((q) => q[1]);
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.5) {
      for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.5) if (pointInRing(ring, x, z)) hi = Math.max(hi, groundHeight(x, z));
    }
    for (const q of ring) hi = Math.max(hi, groundHeight(...q));
  }
  return hi + 0.1;
}

let paneNo = 0;
function buildKindergarten(B) {
  const deck = kgDeckTop(), base = baseOf(KG.roof) - 0.5;
  // the walls: larch from under the ground to the roof's underside, the dark plinth
  for (const wall of ['west', 'south', 'east']) {
    const F = kgFrame(wall);
    facing(B, 'larch', [P(F, 0, 0, base), P(F, F.len, 0, base), P(F, F.len, 0, KG.soffit), P(F, 0, 0, KG.soffit)], [F.n[0], 0, F.n[1]],
      [[0, base - KG.floor], [F.len, base - KG.floor], [F.len, KG.soffit - KG.floor], [0, KG.soffit - KG.floor]]);
    const { hi } = wall === 'west' ? { hi: deck - 0.25 } : groundAlong(F);
    B.box('trim', F, -0.025, F.len + 0.025, 0, 0.025, base, Math.max(KG.floor, hi) + 0.3, C.plinth);
    for (const op of kgOpenings(wall)) {
      let y0 = KG.floor + op.y0, y1 = KG.floor + op.y1;
      if (op.deck) { y0 = deck + (op.kind === 'door' ? 0 : op.y0 - 0.15); y1 = deck + op.y1 - 0.15; }
      else if (op.ground) { const foot = Math.max(KG.floor, groundAlong(F, op.s0, op.s1).hi) + 0.03; y1 = foot + op.y1 - op.y0; y0 = foot; }
      else if (op.y1 < 3.5) { const lift = Math.max(0, groundAlong(F, op.s0, op.s1).hi + 0.5 - y0); y0 += lift; }
      const { s0, s1 } = op;
      if (op.kind === 'door') {
        B.box('trim', F, s0 - 0.1, s1 + 0.1, 0, 0.05, y0, y1 + 0.1, C.kgFrame);
        B.box('trim', F, s0, s1, 0.05, 0.08, y0, y1, C.post);
        B.box('trim', F, s1 - 0.2, s1 - 0.12, 0.08, 0.14, y0 + 0.95, y0 + 1.15, C.handle);
        continue;
      }
      const f = op.kind === 'glazing' ? 0.1 : 0.08;
      B.box('trim', F, s0 - f, s1 + f, 0, 0.05, y0 - f, y1 + f, C.kgFrame);
      const no = paneNo++ + 0.5;
      facing(B, 'glass', [P(F, s0, 0.055, y0), P(F, s1, 0.055, y0), P(F, s1, 0.055, y1), P(F, s0, 0.055, y1)], [F.n[0], 0, F.n[1]],
        [[no, 0.5], [no, 0.5], [no, 0.5], [no, 0.5]]);
      for (let k = 1; k < op.lights; k++) { const s = s0 + ((s1 - s0) * k) / op.lights; B.box('trim', F, s - 0.04, s + 0.04, 0.05, 0.09, y0, y1, C.kgFrame); }
      B.box('trim', F, s0 - f - 0.04, s1 + f + 0.04, 0, 0.13, y0 - f - 0.06, y0 - f, C.sill);
    }
  }
  // the roof's slab with its larch fascia and soffit, a metal cap (its north edge on the centre's wall: no fascia)
  slab(B, KG.roof, KG.soffit, KG.top, { under: C.larchSoffit, edge: C.larchFascia, edges: (F) => F.n[1] > -0.8 });
  const r = outwardRing(KG.roof);
  for (let i = 0; i < r.length; i++) {
    const F = wallFrame(r[i], r[(i + 1) % r.length]);
    if (F.n[1] < -0.8) continue;
    B.box('trim', F, -0.06, F.len + 0.06, -0.05, 0.07, KG.top, KG.top + 0.05, C.cap);
  }
  // the deck: its boards, the skirt under its open edges
  const ring = KG.deck.ring;
  flatRoof(B, ring, deck, { bucket: 'trim', colour: C.deck });
  for (const [a, b] of [[ring[2], ring[3]], [ring[3], ring[0]]]) {
    const low = Math.min(groundHeight(...a), groundHeight(...b), deck) - 0.4;
    const F = wallFrame(a, b);
    facing(B, 'trim', [[a[0], low, a[1]], [b[0], low, b[1]], [b[0], deck, b[1]], [a[0], deck, a[1]]], [F.n[0] + 0.001, 0, F.n[1]], null, { colour: C.skirt });
  }
  // the posts under the roof's west edge
  const PF = wallFrame(KG.posts.a, KG.posts.b), colliders = [], hp = KG.posts.half;
  for (const s of KG.posts.at) {
    B.box('trim', PF, s - hp, s + hp, -0.2 - hp, -0.2 + hp, deck - 0.1, KG.soffit, C.post);
    colliders.push(wallBox(PF, s - hp - 0.02, s + hp + 0.02, -0.2 - hp - 0.02, -0.2 + hp + 0.02, deck - 0.4, KG.soffit));
  }
  return colliders;
}

/**
 * Builds the neighbours of the Langlaufzentrum into `scene`. Returns { group, colliders }: the walls' colliders are
 * js/buildings.js' on the registered outlines; these are the posts under the kindergarten's roof, which stand free of them.
 */
export function buildHerti(scene) {
  const root = new THREE.Group();
  root.name = 'Hertistrasse, the Langlaufzentrum\'s neighbours';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ walls: ['yellow', 'white'], name: 'Herti' }), M = materials();
  paneNo = 0;
  const colliders = buildKindergarten(B);
  for (const h of HERTI.houses) buildHouse(B, h, colliders);
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('herti', { group: root, colliders });
}
