import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, floor, fract, hash, mix, positionWorld, smoothstep, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, litWindow, nightGlow, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import {
  BOLGEN_PLAZA, FRONT, STOREY, WIN, coverAt, fromFront, groundOutlines, lineOf, onWall, outwardRing, part, roofAt, topAt, wallFrame
} from './bolgen-plaza-data.js';

export { BOLGEN_PLAZA };

// Bolgen Plaza rebuilt by hand (js/bolgen-plaza-data.js), standing in for its four swissBUILDINGS3D volumes, which the
// streamed tiles drew as white blocks with the town houses' windows: the long log block on the piste with its cross
// gable and the balcony in the corner, the white plastered house on the Landwasser side with its sgraffito corners, the
// doors under the canopy and the name painted over them, the log middle block and the annex of light boards with the
// bar's openings before it, each under its saddle (or lean-to) roof with deep eaves, dark grey and white in winter. The
// windows are drawn by the walls' materials from their uv (metres along the wall from its middle, metres up the floors'
// grid): small windows in light frames in the logs, dark frames in grey surrounds in the plaster. The protruding log
// ends at the long block's free corners, the gable windows, the deck with its balustrade round the west and south
// fronts, the bar hut on it, the shed by the annex and the flue are trim. Eight meshes: the logs, the plaster, the
// boards, the roofs, the trim (one vertex-coloured mesh), the panes lit at night, the deck and the lettering (one canvas
// atlas). js/shops.js' hanging sign gives way to the building's own.

excludeBuildings(BOLGEN_PLAZA.exclude);
SHOP_EXCLUSIONS.add(BOLGEN_PLAZA.shop);
// (the player's walls on the surveyed volumes, not on OSM's outline, whose south wall stood 1.5 m out on the deck:
// js/landmarks.js)
SURVEYED_FOOTPRINTS.set(BOLGEN_PLAZA.osm, groundOutlines());

// v of a wall: metres up the floors' grid (the windowed floors' top at 40 storeys); closed walls carry v − CLOSED
const UP = (skin) => 40 * STOREY[skin];
const CLOSED = (skin) => 300 * STOREY[skin];

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const LOG = [0.16, 0.085, 0.04], PLASTER = [0.6, 0.6, 0.58], BOARDS = [0.34, 0.22, 0.12], DECK = [0.23, 0.18, 0.13];
const CREAM = [0.55, 0.5, 0.42], FRAME_DARK = [0.07, 0.042, 0.025], SURROUND = [0.36, 0.36, 0.35];
const GLASS = () => mix(vec3(0.02, 0.026, 0.032), vec3(0.08, 0.1, 0.12), worldNoise(0.08));

// A window per bay and windowed floor: its frame (`frame` colour, a `surround` band round it if given), four or six
// panes, lit at night (a restaurant: a faint glow behind most, a few lit)
function windowed(skin, wall, frameC, { surround = null, rows = 2, seed = 7, share = 0.35 } = {}) {
  const W = WIN[skin], S = STOREY[skin];
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.88, metalness: 0 });
  const near = fade(20, 70), glow = nightGlow();
  const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: W.bay, storey: S, closed: CLOSED(skin), winHalf: W.half });
  // sunk into the wall (js/window-depth.js)
  const sunk = windowDepth({ bu, fv, open, half: W.half, lo: W.lo, hi: W.hi });
  const frame = sunk.win, pane = sunk.shape(0.07);
  const h = (W.hi - W.lo) / (rows + 1);
  let bars = smoothstep(0.035, 0.02, abs(sunk.u));
  for (let k = 1; k <= rows; k++) bars = bars.max(smoothstep(0.03, 0.017, abs(sunk.v.sub(W.lo + k * h))));
  bars = bars.mul(near);
  let c = wall;
  if (surround) c = mix(c, vec3(...surround), rect(W.half + 0.13, W.lo - 0.14, W.hi + 0.13).mul(open));
  c = mix(c, vec3(...frameC), frame);
  const shiny = pane.mul(float(1).sub(bars));
  sunk.finish(m, mix(c, GLASS(), shiny));
  m.roughnessNode = mix(float(0.88), float(0.12), shiny);
  m.metalnessNode = shiny.mul(0.5);
  const lit = litWindow(bay, storey.add(half.mul(3.3)), seed, { share, late: 0.06, tone: twoTones([1.0, 0.72, 0.42], [1.0, 0.86, 0.64], 0.7) });
  m.emissiveNode = lit.add(vec3(0.07, 0.05, 0.03)).mul(shiny).mul(glow.mul(1.1));
  sunk.mirror(m, shiny, bay.add(storey.mul(7.3)));
  return m;
}

function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.12, 0.12, 0.125], 0.85);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
  M.pane = SIMPLE_SKINS.glow([0.04, 0.05, 0.06], 0.15, 0.3, [1.0, 0.72, 0.42], 0.5);
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a window per bay and floor lit at night, js/landmark-buildings.js SIMPLE_SKINS)
    const { windowed: w, plain } = SIMPLE_SKINS;
    for (const [skin, rgb] of [['log', LOG], ['plaster', PLASTER], ['boards', BOARDS]]) {
      const W = WIN[skin], S = STOREY[skin];
      M[skin] = w(rgb, S, W.lo / S, W.hi / S, 0.88, 0.35, { bay: W.bay, half: W.half });
    }
    M.deck = plain(DECK, 0.9);
    return M;
  }
  const near = fade(8, 28);
  // The logs: courses of 22 cm (world height), each a shade of its own, dark joints between them fading with distance
  {
    const course = positionWorld.y.div(0.22), cf = fract(course);
    const joint = smoothstep(0.12, 0.0, cf).max(smoothstep(0.86, 1.0, cf)).mul(near);
    const tone = hash(floor(course).mul(17.3).add(floor(uv().x.div(5.3)).mul(3.1)));
    const shade = mix(float(0.5), tone, near).mul(0.5).add(worldNoise(0.3).mul(0.45)).add(0.78);
    const wall = vec3(...LOG).mul(shade).mul(float(1).sub(joint.mul(0.55)));
    M.log = windowed('log', wall, CREAM, { seed: 53 });
  }
  // White plaster, a little weathered; the windows in dark frames in grey sgraffito surrounds
  M.plaster = windowed('plaster', mix(vec3(...PLASTER).mul(0.92), vec3(...PLASTER).mul(1.04), worldNoise(0.3)), FRAME_DARK, { surround: SURROUND, rows: 1, seed: 59 });
  // Light vertical boards (their joints fading with distance), the bar's wide openings
  {
    const U = uv().x;
    const joint = smoothstep(0.42, 0.5, abs(fract(U.div(0.16)).sub(0.5))).mul(near);
    const tone = mix(float(0.5), hash(floor(U.div(0.16)).mul(13.7)), near);
    const wall = vec3(...BOARDS).mul(tone.mul(0.3).add(worldNoise(0.35).mul(0.3)).add(0.78)).mul(float(1).sub(joint.mul(0.45)));
    M.boards = windowed('boards', wall, FRAME_DARK, { rows: 1, seed: 61, share: 0.5 });
  }
  // The deck: weathered planks along the front (v across them), their joints fading with distance
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
    const V = uv().y, row = floor(V.div(0.14));
    const joint = smoothstep(0.4, 0.5, abs(fract(V.div(0.14)).sub(0.5))).mul(fade(6, 24));
    const tone = mix(float(0.5), hash(row.mul(31.1).add(floor(uv().x.div(3.9).add(hash(row))).mul(7.7))), fade(10, 40));
    m.colorNode = vec3(...DECK).mul(tone.mul(0.35).add(worldNoise(0.2).mul(0.3)).add(0.7)).mul(float(1).sub(joint.mul(0.6)));
    M.deck = m;
  }
  return M;
}

// --- The lettering: one canvas atlas ------------------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 256];
export const ATLAS = {
  name: [0, 0, 1024, 56], // the name painted over the white house's doors
  sign: [0, 64, 512, 128], // the carved board
  corner: [520, 64, 64, 128], // a metre of the sgraffito corner (0.5 m wide)
  frieze: [600, 64, 200, 40] // two metres of the frieze
};
const RED_BROWN = '#5a2418';

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // The painted name: "BAR", the name, "RESTAURANT", in dark red serif capitals
  cell('name', (w, h) => {
    g.fillStyle = RED_BROWN;
    g.font = `600 ${Math.round(h * 0.62)}px Georgia, "Times New Roman", serif`;
    g.fillText('BAR', w * 0.1, h * 0.54);
    g.fillText('RESTAURANT', w * 0.84, h * 0.54);
    g.font = `700 ${Math.round(h * 0.78)}px Georgia, "Times New Roman", serif`;
    g.fillText('BOLGEN PLAZA', w * 0.46, h * 0.54);
  });
  // The carved board: dark stained timber, a lighter rim, the name cut in cream
  cell('sign', (w, h) => {
    g.fillStyle = '#3a2414'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#8a6a44'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (let y = 18; y < h - 12; y += 22) g.fillRect(12, y, w - 24, 2);
    g.font = `700 ${Math.round(h * 0.5)}px Georgia, "Times New Roman", serif`;
    g.fillStyle = '#1c0f07'; g.fillText('Bolgen Plaza', w / 2 + 3, h * 0.55 + 3);
    g.fillStyle = '#efdcae'; g.fillText('Bolgen Plaza', w / 2, h * 0.55);
  });
  // The corner: grey ashlar blocks, a long and a short one a metre, white joints
  cell('corner', (w, h) => {
    g.fillStyle = '#8d8d8a';
    g.fillRect(0, 4, w - 2, h / 2 - 8);
    g.fillRect(0, h / 2 + 4, w * 0.62, h / 2 - 8);
    g.strokeStyle = '#d8d8d4'; g.lineWidth = 3;
    g.strokeRect(6, 10, w - 14, h / 2 - 20); g.strokeRect(6, h / 2 + 10, w * 0.62 - 12, h / 2 - 20);
  });
  // The frieze: a grey band with a running wave and dots
  cell('frieze', (w, h) => {
    g.fillStyle = '#8d8d8a'; g.fillRect(0, 2, w, 4); g.fillRect(0, h - 6, w, 4);
    g.strokeStyle = '#7a7a77'; g.lineWidth = 5; g.beginPath();
    for (let x = 0; x <= w; x += 2) { const y = h / 2 + Math.sin((x / w) * Math.PI * 8) * (h * 0.22); if (x === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
    g.fillStyle = '#7a7a77';
    for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(((k + 0.25) / 4) * w, h / 2, 3, 0, Math.PI * 2); g.fill(); }
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The trim's colours (linear)
const C = {
  plinth: [0.17, 0.165, 0.155], fascia: [0.09, 0.05, 0.026], soffit: [0.12, 0.07, 0.036], log: LOG, logEnd: [0.2, 0.11, 0.055],
  cream: CREAM, frame: FRAME_DARK, surround: SURROUND, door: [0.07, 0.04, 0.022], step: [0.3, 0.3, 0.29], boards: BOARDS,
  light: [0.38, 0.26, 0.15], rail: [0.26, 0.17, 0.1], skirt: [0.14, 0.1, 0.07], hatch: [0.03, 0.025, 0.02], flue: [0.06, 0.06, 0.065],
  counter: [0.3, 0.2, 0.11]
};

// Where along the wall the plane under the roof changes (a ridge): the s of each crossing
function planeCrossings(planes, F) {
  const out = [];
  const h = (pl, s) => { const [x, z] = onWall(F, s); return pl.a * x + pl.b * z + pl.c; };
  for (let i = 0; i < planes.length; i++) for (let j = i + 1; j < planes.length; j++) {
    const d0 = h(planes[i], 0) - h(planes[j], 0), d1 = h(planes[i], F.len) - h(planes[j], F.len);
    if (d0 * d1 < 0) out.push((F.len * d0) / (d0 - d1));
  }
  return out;
}
// The wall's stretches by what stands against it: [{ s0, s1, cover }] (the neighbour's lowest roof along a covered one)
function coverStretches(p, F) {
  const at = (s) => coverAt(p, ...onWall(F, s, 0.3));
  const n = Math.max(2, Math.ceil(F.len / 0.5)), out = [];
  let s0 = 0, prev = at(Math.min(F.len, 0.02));
  for (let k = 1; k <= n; k++) {
    const s = Math.min(F.len - 0.02, (k * F.len) / n), c = at(s);
    if ((c === null) === (prev === null)) continue;
    let a = ((k - 1) * F.len) / n, b = s;
    for (let it = 0; it < 12; it++) { const m = (a + b) / 2; if ((at(m) === null) === (prev === null)) a = m; else b = m; }
    out.push({ s0, s1: b, cover: prev });
    s0 = b; prev = c;
  }
  out.push({ s0, s1: F.len, cover: prev });
  for (const st of out) if (st.cover !== null) {
    let lo = Infinity;
    for (let k = 0; k <= 4; k++) { const c = at(st.s0 + (st.s1 - st.s0) * (0.02 + (0.96 * k) / 4)); if (c !== null) lo = Math.min(lo, c); }
    st.cover = lo;
  }
  return out;
}

// One wall: the plinth under the floor, the windowed floors, the knee wall and the gable over them, each cut where the
// roof's line, a neighbour's roof or a band changes
function buildWall(B, p, F) {
  const base = p.floor - BOLGEN_PLAZA.base, mid = F.len / 2, line = lineOf(p);
  const top = (s) => topAt(p, ...onWall(F, s));
  const bands = [[base, p.floor, 'plinth'], [p.floor, line, F.len >= 2.4 ? 'win' : 'closed'], [line, Infinity, 'closed']];
  const cuts = new Set([0, F.len, ...planeCrossings(p.planes, F)]);
  const stretches = coverStretches(p, F);
  for (const st of stretches) cuts.add(st.s0).add(st.s1);
  const levels = new Set(bands.flatMap(([a, b]) => [a, b]));
  for (const st of stretches) if (st.cover !== null) levels.add(st.cover);
  const sorted0 = [...cuts].sort((a, b) => a - b);
  for (let i = 1; i < sorted0.length; i++) {
    const a = sorted0[i - 1], b = sorted0[i], ta = top(a), tb = top(b);
    for (const y of levels) if (Number.isFinite(y) && (ta - y) * (tb - y) < 0) cuts.add(a + ((b - a) * (y - ta)) / (tb - ta));
  }
  const s = [...cuts].filter((v) => v >= 0 && v <= F.len).sort((a, b) => a - b);
  const P = (u, y) => { const [x, z] = onWall(F, u); return [x, y, z]; };
  for (let i = 1; i < s.length; i++) {
    const s0 = s[i - 1], s1 = s[i];
    if (s1 - s0 < 0.005) continue;
    const sm = (s0 + s1) / 2, st = stretches.find((q) => sm >= q.s0 && sm <= q.s1);
    const bottom = st && st.cover !== null ? Math.max(base, st.cover) : base;
    const t0 = top(s0), t1 = top(s1);
    for (const [y0b, y1b, kind] of bands) {
      const lo = Math.max(bottom, y0b), a0 = Math.min(t0, y1b), a1 = Math.min(t1, y1b);
      if (a0 <= lo + 0.001 && a1 <= lo + 0.001) continue;
      if (kind === 'plinth') { B.quad('trim', P(s0, lo), P(s1, lo), P(s1, a1), P(s0, a0), undefined, { colour: C.plinth }); continue; }
      // (no windows cut by a neighbour's roof or the roof's line)
      const win = kind === 'win' && lo <= y0b + 0.01 && Math.min(a0, a1) >= y1b - 0.01;
      const v = (y) => y - line + UP(p.skin) - (win ? 0 : CLOSED(p.skin));
      B.quad(p.skin, P(s0, lo), P(s1, lo), P(s1, a1), P(s0, a0), [[s0 - mid, v(lo)], [s1 - mid, v(lo)], [s1 - mid, v(a1)], [s0 - mid, v(a0)]], { half: win ? mid : 0 });
    }
  }
}

// Clip a polygon ([x, z]) to the half-plane k·(x, z) + c <= 0
function clipHalf(poly, kx, kz, c) {
  const out = [], f = (q) => kx * q[0] + kz * q[1] + c;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b);
    if (fa <= 0) out.push(a);
    if (fa * fb < 0) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
// The roof: each plane over the part of the eaves where it is the lowest, facing up; the soffit under it and the
// bargeboards round its edge in the fascia's colour
function buildRoof(B, p) {
  const E = outwardRing(p.eaves), planes = p.planes;
  for (let i = 0; i < planes.length; i++) {
    let poly = E.map((q) => [...q]);
    for (let j = 0; j < planes.length && poly.length >= 3; j++) if (j !== i) poly = clipHalf(poly, planes[i].a - planes[j].a, planes[i].b - planes[j].b, planes[i].c - planes[j].c);
    if (poly.length < 3) continue;
    const pl = planes[i], y = (q) => pl.a * q[0] + pl.b * q[1] + pl.c;
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(poly.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
      const t = [poly[a], poly[b], poly[c]].map((q) => [q[0], y(q), q[1]]);
      const up = (t[1][2] - t[0][2]) * (t[2][0] - t[0][0]) - (t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) > 0;
      const tri = up ? t : [t[0], t[2], t[1]];
      B.tri('roof', tri[0], tri[1], tri[2], tri.map((q) => [q[0], q[2]]));
      const d = tri.map((q) => [q[0], q[1] - 0.24, q[2]]);
      B.tri('trim', d[0], d[2], d[1], undefined, { colour: C.soffit });
    }
  }
  for (let i = 0; i < E.length; i++) {
    const F = wallFrame(E[i], E[(i + 1) % E.length]);
    if (F.len < 0.05) continue;
    const s = [0, ...planeCrossings(planes, F), F.len].sort((a, b) => a - b);
    for (let k = 1; k < s.length; k++) {
      const P = (u, dy) => { const [x, z] = onWall(F, u); return [x, roofAt(planes, x, z) + dy, z]; };
      B.quad('trim', P(s[k - 1], -0.26), P(s[k], -0.26), P(s[k], 0.01), P(s[k - 1], 0.01), undefined, { colour: C.fascia });
    }
  }
}

// A quad facing `want` ([x, y, z]) whichever way its corners run
function facing(B, bucket, pts, want, uvs = undefined, opt = {}) {
  const [a, b, , d] = pts;
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  if (n[0] * want[0] + n[1] * want[1] + n[2] * want[2] >= 0) B.quad(bucket, ...pts, uvs, opt);
  else B.quad(bucket, pts[0], pts[3], pts[2], pts[1], uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], opt);
}
// A point of a frame at (s, o) and height y
const at3 = (F, s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
// A box in a frame whose bottom and top run from (y00, y01) at s0 to (y10, y11) at s1 (a board along a sloping deck)
function slopedBox(B, F, s0, s1, o0, o1, y00, y01, y10, y11, colour) {
  const opt = { colour }, P = at3;
  const up = [0, 1, 0], out = [F.n[0], 0, F.n[1]], back = [-F.n[0], 0, -F.n[1]], left = [-F.u[0], 0, -F.u[1]], right = [F.u[0], 0, F.u[1]];
  facing(B, 'trim', [P(F, s0, o1, y00), P(F, s1, o1, y10), P(F, s1, o1, y11), P(F, s0, o1, y01)], out, undefined, opt);
  facing(B, 'trim', [P(F, s0, o0, y00), P(F, s1, o0, y10), P(F, s1, o0, y11), P(F, s0, o0, y01)], back, undefined, opt);
  facing(B, 'trim', [P(F, s0, o0, y01), P(F, s1, o0, y11), P(F, s1, o1, y11), P(F, s0, o1, y01)], up, undefined, opt);
  facing(B, 'trim', [P(F, s0, o0, y00), P(F, s0, o1, y00), P(F, s0, o1, y01), P(F, s0, o0, y01)], left, undefined, opt);
  facing(B, 'trim', [P(F, s1, o0, y10), P(F, s1, o1, y10), P(F, s1, o1, y11), P(F, s1, o0, y11)], right, undefined, opt);
}

// A window as trim on a wall (a gable's, the cross gable's): the light frame, the pane (lit at night), a cross of bars
function trimWindow(B, F, s, half, y0, y1, frameC = C.cream) {
  B.box('trim', F, s - half, s + half, 0, 0.06, y0, y1, frameC);
  B.quad('pane', at3(F, s - half + 0.07, 0.065, y0 + 0.07), at3(F, s + half - 0.07, 0.065, y0 + 0.07), at3(F, s + half - 0.07, 0.065, y1 - 0.07), at3(F, s - half + 0.07, 0.065, y1 - 0.07));
  B.box('trim', F, s - 0.02, s + 0.02, 0.06, 0.085, y0 + 0.07, y1 - 0.07, frameC);
  const ym = (y0 + y1) / 2;
  B.box('trim', F, s - half + 0.07, s + half - 0.07, 0.06, 0.085, ym - 0.02, ym + 0.02, frameC);
}

// The cross gable on the long block's south roof: its face over the wall, its sides down to the roof, its own roof
// back into the main one, two windows
function buildDormer(B) {
  const D = BOLGEN_PLAZA.dormer, west = part('west'), F = FRONT;
  const yw = topAt(west, ...fromFront((D.s0 + D.s1) / 2, 0)); // (the main roof at the wall: parallel to it)
  const sm = (D.s0 + D.s1) / 2, slope = (D.apex - D.eave) / (sm - D.s0 + D.overhang);
  const ys = D.eave + slope * D.overhang; // the cross gable's roof over its sides
  const line = lineOf(west), mid = F.len / 2;
  const v = (y) => y - line + UP('log') - CLOSED('log');
  // the face
  B.quad('log', at3(F, D.s0, 0, yw), at3(F, D.s1, 0, yw), at3(F, D.s1, 0, ys), at3(F, D.s0, 0, ys), [[D.s0 - mid, v(yw)], [D.s1 - mid, v(yw)], [D.s1 - mid, v(ys)], [D.s0 - mid, v(ys)]]);
  B.tri('log', at3(F, D.s0, 0, ys), at3(F, D.s1, 0, ys), at3(F, sm, 0, D.apex), [[D.s0 - mid, v(ys)], [D.s1 - mid, v(ys)], [sm - mid, v(D.apex)]]);
  // the sides: from the main roof up to the cross gable's roof, back to where the main roof reaches it
  const roofAtO = (s, o) => topAt(west, ...fromFront(s, o));
  let oEnd = 0;
  while (oEnd > D.back && roofAtO(D.s0, oEnd) < ys) oEnd -= 0.05;
  for (const [s, dir] of [[D.s0, -1], [D.s1, 1]]) {
    const want = [F.u[0] * dir, 0, F.u[1] * dir];
    const p0 = at3(F, s, 0, yw), p1 = at3(F, s, 0, ys), p2 = at3(F, s, oEnd, ys);
    const n = (() => { const a = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], b = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]]; return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; })();
    const tri = n[0] * want[0] + n[2] * want[2] >= 0 ? [p0, p1, p2] : [p0, p2, p1];
    B.tri('log', ...tri, [[0, v(yw)], [0, v(ys)], [1, v(ys)]]);
  }
  // its roof: two planes from the ridge out over the face back into the main roof, the soffit, the bargeboards
  for (const [se, dir] of [[D.s0 - D.overhang, -1], [D.s1 + D.overhang, 1]]) {
    const pts = [at3(F, se, D.out, D.eave), at3(F, sm, D.out, D.apex), at3(F, sm, D.back, D.apex), at3(F, se, D.back, D.eave)];
    facing(B, 'roof', pts, [0, 1, 0], pts.map((q) => [q[0], q[2]]));
    facing(B, 'trim', pts.map((q) => [q[0], q[1] - 0.22, q[2]]), [0, -1, 0], undefined, { colour: C.soffit });
    const edge = [at3(F, se, D.out, D.eave - 0.24), at3(F, sm, D.out, D.apex - 0.24), at3(F, sm, D.out, D.apex + 0.01), at3(F, se, D.out, D.eave + 0.01)];
    facing(B, 'trim', edge, [F.n[0], 0, F.n[1]], undefined, { colour: C.fascia });
    const side = [at3(F, se, D.out, D.eave - 0.24), at3(F, se, D.back, D.eave - 0.24), at3(F, se, D.back, D.eave + 0.01), at3(F, se, D.out, D.eave + 0.01)];
    facing(B, 'trim', side, [F.u[0] * dir, 0, F.u[1] * dir], undefined, { colour: C.fascia });
  }
  for (const d of D.windows) trimWindow(B, F, sm + d, D.win.half, yw + D.win.lo, yw + D.win.hi);
}

// The balcony in the corner: the slab at the first floor, the solid railing of light boards with the name, two posts
function buildBalcony(B, colliders) {
  const K = BOLGEN_PLAZA.balcony, F = FRONT, y = part('west').floor + STOREY.log;
  B.box('trim', F, K.s0, K.s1, 0, K.out, y - 0.22, y, C.rail);
  B.box('trim', F, K.s0, K.s1, K.out - 0.06, K.out, y, y + K.rail, C.light);
  B.box('trim', F, K.s0, K.s0 + 0.06, 0, K.out - 0.06, y, y + K.rail, C.light);
  B.box('trim', F, K.s0 - 0.03, K.s1, K.out - 0.09, K.out + 0.03, y + K.rail, y + K.rail + 0.07, C.rail);
  for (let s = K.s0 + 0.4; s < K.s1 - 0.2; s += 0.55) B.box('trim', F, s - 0.015, s + 0.015, K.out, K.out + 0.015, y + 0.05, y + K.rail - 0.05, C.rail);
  B.decal(F, K.sign.s0, K.sign.s1, K.out + 0.03, y + K.sign.y0, y + K.sign.y1, 'sign');
  for (const s of [K.s0 + 0.12, K.s1 - 0.35]) {
    const [x, z] = fromFront(s, K.out - 0.12), g = groundHeight(x, z);
    B.box('trim', F, s - 0.09, s + 0.09, K.out - 0.21, K.out - 0.03, g - 0.3, y - 0.22, C.rail);
    colliders.push(obb(x, z, 0.1, 0.1, F.u[0], -F.u[1], g - 0.3, y));
  }
}

// The protruding log ends at the long block's free corners (the west gable's two), the courses alternating
function buildLogEnds(B) {
  const p = part('west'), R = outwardRing(p.ring), n = R.length;
  const corners = [[-492.8, 605.9], [-487.6, 616.4]];
  for (const c of corners) {
    const i = R.findIndex((q) => Math.hypot(q[0] - c[0], q[1] - c[1]) < 0.05);
    const F1 = wallFrame(R[(i + n - 1) % n], R[i]), F2 = wallFrame(R[i], R[(i + 1) % n]);
    const top = topAt(p, ...c) - 0.3;
    for (let y = p.floor, k = 0; y < top - 0.2; y += 0.22, k++) {
      if (k % 2) B.box('trim', F1, F1.len, F1.len + 0.32, -0.24, 0.02, y, y + 0.2, C.logEnd);
      else B.box('trim', F2, -0.32, 0, -0.24, 0.02, y, y + 0.2, C.logEnd);
    }
  }
}

// The white house's front on the Landwasser: the doors over the windows' places, their steps, the canopy and its
// brackets, the painted name; the sgraffito corners and the frieze on its two free walls
function buildEntrance(B) {
  const E = BOLGEN_PLAZA.entrance, F = wallFrame(E.a, E.b), mid = F.len / 2, y = part('north').floor;
  for (const u of E.doors) {
    const s = mid + u;
    B.box('trim', F, s - E.doorHalf - 0.1, s + E.doorHalf + 0.1, 0, 0.03, y, y + E.doorTop + 0.1, C.surround);
    B.box('trim', F, s - E.doorHalf, s + E.doorHalf, 0.03, 0.08, y, y + E.doorTop, C.door);
    B.quad('pane', at3(F, s - 0.3, 0.085, y + 1.5), at3(F, s + 0.3, 0.085, y + 1.5), at3(F, s + 0.3, 0.085, y + 2.3), at3(F, s - 0.3, 0.085, y + 2.3));
    const g = groundHeight(...onWall(F, s, 0.6));
    B.box('trim', F, s - E.doorHalf - 0.25, s + E.doorHalf + 0.25, 0, 0.7, Math.min(g, y) - 0.3, y, C.step);
  }
  const K = E.canopy;
  B.box('trim', F, K.from, F.len - K.from, 0, K.out, y + K.y, y + K.y + 0.16, C.fascia, { top: 'roof' });
  for (const s of [K.from + 0.2, mid, F.len - K.from - 0.2]) B.box('trim', F, s - 0.05, s + 0.05, 0, K.out - 0.15, y + K.y - 0.4, y + K.y, C.fascia);
  B.decal(F, mid - E.name.w / 2, mid + E.name.w / 2, 0.03, y + E.name.y0, y + E.name.y1, 'name');
  const S = BOLGEN_PLAZA.sgraffito, w = S.corner, p = part('north');
  for (const [a, b] of S.walls) {
    const W = wallFrame(a, b);
    for (const [s0, s1, mirror] of [[0, w, false], [W.len - w, W.len, true]]) {
      const top = Math.min(topAt(p, ...onWall(W, s0)), topAt(p, ...onWall(W, s1))) - 0.2;
      for (let y0 = y; y0 + 1 <= top; y0 += 1) B.decal(W, s0, s1, 0.02, y0, y0 + 1, 'corner', { mirror });
    }
    const n = Math.floor((W.len - 2 * w) / 2), from = (W.len - n * 2) / 2;
    for (let k = 0; k < n; k++) B.decal(W, from + k * 2, from + k * 2 + 2, 0.02, y + S.frieze[0], y + S.frieze[1], 'frieze');
  }
}

// The deck: its boards over the ground (a grid following it), the skirt closing the gap under its outer edge, the
// balustrade along it (posts, a solid panel of boards, the handrail; the gaps open) and the balustrade's colliders
const deckY = (x, z) => groundHeight(x, z) + BOLGEN_PLAZA.deck.lift;
function buildDeck(B, colliders) {
  const D = BOLGEN_PLAZA.deck;
  for (const [s0, s1, o0, o1] of D.rects) {
    const ns = Math.ceil((s1 - s0) / 1.5), no = Math.ceil((o1 - o0) / 1.5);
    const P = (i, j) => { const s = s0 + ((s1 - s0) * i) / ns, o = o0 + ((o1 - o0) * j) / no, [x, z] = fromFront(s, o); return { p: [x, deckY(x, z), z], uv: [s, o] }; };
    for (let i = 0; i < ns; i++) for (let j = 0; j < no; j++) {
      const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
      facing(B, 'deck', q.map((r) => r.p), [0, 1, 0], q.map((r) => r.uv));
    }
  }
  // the skirt along the outer edge
  for (let k = 1; k < D.edge.length; k++) {
    const a = fromFront(...D.edge[k - 1]), b = fromFront(...D.edge[k]), E = wallFrame(a, b), n = Math.ceil(E.len / 1.5);
    for (let i = 0; i < n; i++) {
      const s0 = (E.len * i) / n, s1 = (E.len * (i + 1)) / n, y0 = deckY(...onWall(E, s0)), y1 = deckY(...onWall(E, s1));
      slopedBox(B, E, s0, s1, -0.03, 0.03, y0 - 0.45, y0, y1 - 0.45, y1, C.skirt);
    }
  }
  // the balustrade: in pieces of up to 1.6 m, each following the deck
  for (const [p, q] of D.railing) {
    const a = fromFront(...p), b = fromFront(...q), E = wallFrame(a, b), n = Math.max(1, Math.ceil(E.len / 1.6));
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i <= n; i++) {
      const s = (E.len * i) / n, y = deckY(...onWall(E, s));
      lo = Math.min(lo, y); hi = Math.max(hi, y);
      B.box('trim', E, s - 0.06, s + 0.06, -0.06, 0.06, y - 0.2, y + D.rail, C.rail);
      if (i === n) break;
      const s1 = (E.len * (i + 1)) / n, y1 = deckY(...onWall(E, s1));
      slopedBox(B, E, s + 0.06, s1 - 0.06, -0.02, 0.02, y + 0.12, y + D.rail - 0.12, y1 + 0.12, y1 + D.rail - 0.12, C.light);
      slopedBox(B, E, s, s1, -0.05, 0.05, y + D.rail - 0.06, y + D.rail + 0.01, y1 + D.rail - 0.06, y1 + D.rail + 0.01, C.rail);
    }
    const [cx, cz] = onWall(E, E.len / 2);
    colliders.push(obb(cx, cz, E.len / 2 + 0.06, 0.08, E.u[0], -E.u[1], lo - 0.4, hi + D.rail));
  }
}

// A small timber hut over a rectangle of a frame: its walls, a saddle roof (ridge along s) or a lean-to (falling to o1)
function buildHut(B, F, [s0, s1, o0, o1], wallH, { ridge = 0, fall = 0, colour, hatch = false }, colliders) {
  let g = -Infinity, low = Infinity;
  for (const [s, o] of [[s0, o0], [s1, o0], [s1, o1], [s0, o1]]) { const y = groundHeight(...onWall(F, s, o)); g = Math.max(g, y); low = Math.min(low, y); }
  g += BOLGEN_PLAZA.deck.lift;
  const y1 = g + wallH, ov = 0.35;
  B.box('trim', F, s0, s1, o0, o1, low - 0.3, y1, colour);
  if (hatch) {
    // the serving hatch towards the piste, its counter
    const sm = (s0 + s1) / 2;
    B.box('trim', F, sm - 0.8, sm + 0.8, o1, o1 + 0.02, g + 1.05, g + 1.95, C.hatch);
    B.box('trim', F, sm - 0.95, sm + 0.95, o1, o1 + 0.35, g + 1.0, g + 1.06, C.counter);
  }
  if (ridge) {
    const om = (o0 + o1) / 2, yr = y1 + ridge, slope = ridge / (om - o0);
    const ye = y1 - slope * ov;
    for (const oe of [o0 - ov, o1 + ov]) {
      const pts = [at3(F, s0 - ov, oe, ye), at3(F, s1 + ov, oe, ye), at3(F, s1 + ov, om, yr), at3(F, s0 - ov, om, yr)];
      facing(B, 'roof', pts, [0, 1, 0], pts.map((q) => [q[0], q[2]]));
      facing(B, 'trim', pts.map((q) => [q[0], q[1] - 0.12, q[2]]), [0, -1, 0], undefined, { colour: C.fascia });
    }
    for (const s of [s0, s1]) {
      const want = [F.u[0] * (s === s0 ? -1 : 1), 0, F.u[1] * (s === s0 ? -1 : 1)];
      const p0 = at3(F, s, o0, y1), p1 = at3(F, s, o1, y1), p2 = at3(F, s, om, yr);
      const n = [(p1[1] - p0[1]) * (p2[2] - p0[2]) - (p1[2] - p0[2]) * (p2[1] - p0[1]), 0, (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0])];
      const tri = n[0] * want[0] + n[2] * want[2] >= 0 ? [p0, p1, p2] : [p0, p2, p1];
      B.tri('trim', ...tri, undefined, { colour });
    }
  } else {
    const pts = [at3(F, s0 - ov, o0 - ov, y1 + fall + 0.03), at3(F, s1 + ov, o0 - ov, y1 + fall + 0.03), at3(F, s1 + ov, o1 + ov, y1 - 0.05), at3(F, s0 - ov, o1 + ov, y1 - 0.05)];
    facing(B, 'roof', pts, [0, 1, 0], pts.map((q) => [q[0], q[2]]));
    facing(B, 'trim', pts.map((q) => [q[0], q[1] - 0.12, q[2]]), [0, -1, 0], undefined, { colour: C.fascia });
    // (the high side's strip and the two sloping ends up to the roof)
    B.box('trim', F, s0, s1, o0, o0 + 0.1, y1, y1 + fall, colour);
    for (const s of [s0, s1]) {
      const want = [F.u[0] * (s === s0 ? -1 : 1), 0, F.u[1] * (s === s0 ? -1 : 1)];
      facing(B, 'trim', [at3(F, s, o0, y1), at3(F, s, o1, y1), at3(F, s, o1, y1 + 0.001), at3(F, s, o0, y1 + fall)], want, undefined, { colour });
    }
  }
  const [cx, cz] = onWall(F, (s0 + s1) / 2, (o0 + o1) / 2);
  colliders.push(obb(cx, cz, (s1 - s0) / 2, (o1 - o0) / 2, F.u[0], -F.u[1], low - 0.3, y1 + ridge + fall));
}

/** A thin oriented box collider at world heights (js/buildings.js): its middle, half sizes, the long axis (cs, −sn) */
function obb(cx, cz, hx, hz, cs, sn, y0, y1) {
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}

/**
 * Builds Bolgen Plaza into `scene`. Returns { group, colliders }: the walls stand on the surveyed outlines (registered
 * above for js/buildings.js); the colliders are the deck's balustrade, the balcony's posts, the bar hut and the shed.
 */
export function buildBolgenPlaza(scene) {
  const root = new THREE.Group();
  root.name = 'Bolgen Plaza';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: ['log', 'plaster', 'boards'], name: 'Bolgen Plaza' }), M = materials();
  const colliders = [];
  for (const p of BOLGEN_PLAZA.parts) {
    const R = outwardRing(p.ring);
    for (let i = 0; i < R.length; i++) {
      const F = wallFrame(R[i], R[(i + 1) % R.length]);
      if (F.len >= 0.05) buildWall(B, p, F);
    }
    buildRoof(B, p);
  }
  buildDormer(B);
  buildBalcony(B, colliders);
  buildLogEnds(B);
  // the west gable's windows over the windowed floors
  {
    const G = BOLGEN_PLAZA.gableWindows, F = wallFrame([-492.8, 605.9], [-487.6, 616.4]), line = lineOf(part('west'));
    for (const d of G.at) trimWindow(B, F, F.len / 2 + d, G.half, line + G.lo, line + G.hi);
  }
  buildEntrance(B);
  // the name on a board in the long block's knee wall towards the Landwasser
  {
    const S = BOLGEN_PLAZA.northSign, F = wallFrame(S.a, S.b), line = lineOf(part('west'));
    B.box('trim', F, S.s0 - 0.05, S.s1 + 0.05, 0, 0.03, line + S.y0 - 0.05, line + S.y1 + 0.05, C.fascia);
    B.decal(F, S.s0, S.s1, 0.035, line + S.y0, line + S.y1, 'sign');
  }
  buildDeck(B, colliders);
  buildHut(B, FRONT, BOLGEN_PLAZA.hut.rect, BOLGEN_PLAZA.hut.wall, { ridge: BOLGEN_PLAZA.hut.ridge, colour: C.log, hatch: true }, colliders);
  {
    const S = BOLGEN_PLAZA.shed;
    buildHut(B, wallFrame(S.a, S.b), S.rect, S.wall, { fall: S.fall, colour: C.boards }, colliders);
  }
  // the stove's flue
  {
    const K = BOLGEN_PLAZA.chimney, F0 = { a: [K.x, K.z], u: [1, 0], n: [0, 1], len: 1 };
    B.box('trim', F0, -K.half, K.half, -K.half, K.half, -17.0, K.top, C.flue);
    B.box('trim', F0, -K.half - 0.08, K.half + 0.08, -K.half - 0.08, K.half + 0.08, K.top, K.top + 0.1, C.flue);
  }
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('bolgen-plaza', { group: root, colliders });
}
