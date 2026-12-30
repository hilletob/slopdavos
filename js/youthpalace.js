import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, floor, fract, hash, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import { LOGGIA_BAY, MAIN_SD, YOUTHPALACE, floorY, frontFrame, groundOutline, loggiaBays, onWall, parts, sd, wallFrame } from './youthpalace-data.js';

export { YOUTHPALACE };

// The Youthpalace rebuilt by hand (js/youthpalace-data.js), standing in for its three swissBUILDINGS3D volumes, which
// the streamed tiles drew as white blocks with the town houses' windows: the former sanatorium of the 1930s in pale
// cream plaster, its valley front a row of deep loggias on the four upper floors (white solid parapets, thin posts, a
// French window in every bay of the rooms behind, an awning drawn in some), the glazed floor and the arcade of round
// arches under them, the plinth on the forecourt; the west corner glazed on the three upper floors, the west end's three
// cantilevered balconies with tan panels in white rails; the east block with the stair's glazed strip, an oriel and the
// low porch; the deep eave over everything, the attic with the house's name, the penthouse with its orange panel and the
// lift's machine room, a light rail and a board fence on the roofs. Windows are drawn by the walls' materials from
// their uv (metres along the wall from its middle, metres up the floors' grid). Six meshes: the walls, the loggias' back
// wall, the glass, the trim (one vertex-coloured mesh), the roofs and the decals (one canvas atlas).

excludeBuildings(YOUTHPALACE.exclude);
// (the player's walls on the block and the porch, one outline: js/landmarks.js)
SURVEYED_FOOTPRINTS.set(YOUTHPALACE.osm, [groundOutline()]);

const STOREY = YOUTHPALACE.storey, LINE = YOUTHPALACE.line, BASE = YOUTHPALACE.base, D = YOUTHPALACE.depth, LEN = YOUTHPALACE.length;
const BAY = 3.0; // a punched window's bay along the plain walls
// v of a wall: metres up the floors' grid, a floor's top at every multiple of STOREY (the part's `line` at 40 of them);
// closed walls carry v − CLOSED
const UP = 40 * STOREY;
const CLOSED = 300 * STOREY;
// A punched window in its storey (m up from the floor's foot) and its half width; the loggias' French windows
export const WIN = { lo: 0.9, hi: 2.35, half: 0.55 };
export const DOOR = { lo: 0.08, hi: 2.45, half: 0.95 };

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const CREAM = [0.58, 0.52, 0.39], WHITE = [0.64, 0.64, 0.6];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.25, 0.22, 0.18], 0.92);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a lit window per bay and floor at night, js/landmark-buildings.js SIMPLE_SKINS)
    M.plaster = SIMPLE_SKINS.windowed([0.54, 0.49, 0.38], STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.9, 0.4, { bay: BAY, half: WIN.half });
    M.loggia = SIMPLE_SKINS.windowed([0.5, 0.46, 0.37], STOREY, DOOR.lo / STOREY, DOOR.hi / STOREY, 0.9, 0.35, { bay: LOGGIA_BAY, half: DOOR.half });
    M.glass = SIMPLE_SKINS.glow([0.12, 0.15, 0.16], 0.1, 0.7, [1.0, 0.82, 0.58], 0.35);
    return M;
  }
  const U = uv().x, V = uv().y;
  const near = fade(140, 420), fine = fade(8, 28);
  const glow = nightGlow();
  const plaster = (k) => mix(vec3(...CREAM).mul(0.94 * k), vec3(...CREAM).mul(1.04 * k), worldNoise(0.25));
  const glassC = mix(vec3(0.025, 0.03, 0.036), vec3(0.08, 0.1, 0.11), worldNoise(0.07));
  const tone = twoTones([1.0, 0.76, 0.46], [0.88, 0.9, 1.0], 0.82);
  // Cream plaster with a punched window per bay and floor: a white frame, two casements and a transom, a white sill; a
  // curtain drawn in some
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: WIN.half });
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: WIN.half, lo: WIN.lo, hi: WIN.hi });
    const win = sunk.win;
    const bars = smoothstep(0.04, 0.025, abs(sunk.u)).max(smoothstep(0.035, 0.02, abs(sunk.v.sub(WIN.hi - 0.5))));
    const pane = sunk.rect(WIN.half - 0.07, WIN.lo + 0.07, WIN.hi - 0.07).mul(float(1).sub(bars.mul(near))).mul(open);
    const sill = rect(WIN.half + 0.07, WIN.lo - 0.08, WIN.lo).mul(open).mul(near);
    const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(half.mul(13.1)));
    const curtain = step(0.7, id).mul(smoothstep(0.17, 0.13, abs(abs(sunk.u).sub(WIN.half - 0.2)))).mul(pane).mul(near);
    let c = mix(plaster(1), vec3(...WHITE), sill.max(win));
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.42, 0.2, 0.12), curtain);
    sunk.finish(m, c);
    const shiny = pane.mul(float(1).sub(curtain));
    m.roughnessNode = mix(float(0.92), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.5);
    // (a youth hostel: rooms lit here and there in the evening, fewer towards midnight)
    m.emissiveNode = litWindow(bay, storey.add(half.mul(3.3)), 23, { share: 0.38, late: 0.1, tone }).mul(pane).mul(glow.mul(1.1));
    sunk.mirror(m, shiny, id);
    M.plaster = m;
  }
  // The loggias' back wall: a French window in every bay (white frame, two leaves, a transom), an awning drawn down in
  // some (yellow and white stripes, fading out far off)
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: LOGGIA_BAY, storey: STOREY, closed: CLOSED, winHalf: DOOR.half });
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: DOOR.half, lo: DOOR.lo, hi: DOOR.hi });
    const win = sunk.win;
    const bars = smoothstep(0.045, 0.03, abs(sunk.u)).max(smoothstep(0.04, 0.025, abs(sunk.v.sub(DOOR.hi - 0.45))));
    const pane = sunk.rect(DOOR.half - 0.08, DOOR.lo + 0.1, DOOR.hi - 0.08).mul(float(1).sub(bars.mul(near))).mul(open);
    const id = hash(bay.mul(19.3).add(storey.mul(57.1)).add(half.mul(7.7)));
    const awning = step(0.78, id).mul(rect(1.55, DOOR.hi - 1.05, DOOR.hi + 0.25)).mul(open);
    const stripes = smoothstep(0.45, 0.55, abs(fract(bu.div(0.32)).sub(0.5)).mul(2)).mul(fine);
    let c = mix(plaster(0.96), vec3(...WHITE), win);
    c = mix(c, glassC, pane);
    c = mix(c, mix(vec3(0.62, 0.46, 0.12), vec3(0.62, 0.6, 0.52), stripes), awning);
    sunk.finish(m, c);
    const shiny = pane.mul(float(1).sub(awning));
    m.roughnessNode = mix(float(0.92), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.5);
    m.emissiveNode = litWindow(bay, storey.add(half.mul(2.1)), 41, { share: 0.32, late: 0.08, tone }).mul(pane).mul(glow.mul(1.1));
    sunk.mirror(m, shiny, id);
    M.loggia = m;
  }
  // The glazing (the corner bays, the glazed floor over the arcade, the stair's strip, the oriel, the porch): white
  // posts every 1.2 m, a rail every 1.0 m, lit faintly at night
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.75 });
    const mu = abs(fract(U.div(1.2)).sub(0.5)), mv = abs(fract(V.div(1.0)).sub(0.5));
    const frame = smoothstep(0.455, 0.475, mu).max(smoothstep(0.45, 0.47, mv)).mul(near.mul(0.85).add(0.15));
    const paneId = hash(floor(U.div(1.2)).mul(13.1).add(floor(V.div(2.0)).mul(7.3)));
    m.colorNode = mix(mix(vec3(0.06, 0.08, 0.09), vec3(0.13, 0.16, 0.17), paneId), vec3(...WHITE), frame);
    m.roughnessNode = mix(float(0.1), float(0.7), frame);
    m.metalnessNode = mix(float(0.75), float(0), frame);
    m.emissiveNode = vec3(1.0, 0.82, 0.58).mul(float(1).sub(frame)).mul(step(0.55, paneId).mul(0.8).add(0.2)).mul(glow.mul(0.35));
    M.glass = m;
  }
  return M;
}

// --- The arches and the name: one canvas atlas -----------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  arch: [0, 0, 192, 162], // one bay of the arcade: 3.57 m by 3.0 m
  name: [0, 230, 1000, 256] // the house's name on the attic: 8.5 m by 2.2 m
};

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  // A round arch: the opening dark (the arcade's shade, a window at its back), its reveal, a low parapet with flower
  // boxes
  cell('arch', (w, h) => {
    const px = w / LOGGIA_BAY, cx = w / 2, r = 1.25 * px, spring = h - 0.12 * px - r;
    const opening = () => { g.beginPath(); g.moveTo(cx - r, h); g.lineTo(cx - r, spring); g.arc(cx, spring, r, Math.PI, 0); g.lineTo(cx + r, h); g.closePath(); };
    g.fillStyle = '#c9bc9c'; opening(); g.save(); g.translate(0, -3); g.scale(1, 1); g.fill(); g.restore();
    const grad = g.createLinearGradient(0, spring - r, 0, h);
    grad.addColorStop(0, '#231e19'); grad.addColorStop(1, '#3c342b');
    g.fillStyle = grad; opening(); g.fill();
    g.fillStyle = '#4e4a44'; g.fillRect(cx - 0.45 * px, h - 2.3 * px, 0.9 * px, 1.4 * px); // a window at the back
    g.fillStyle = '#e6dcc4'; g.fillRect(cx - r, h - 0.9 * px, 2 * r, 0.9 * px); // the parapet
    g.fillStyle = '#b8ab8c'; g.fillRect(cx - r, h - 0.92 * px, 2 * r, 3);
    g.fillStyle = '#5b3a22'; g.fillRect(cx - 0.8 * px, h - 1.1 * px, 1.6 * px, 0.2 * px); // a flower box
    g.fillStyle = '#c0322a';
    for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(cx - 0.7 * px + i * 0.23 * px, h - 1.16 * px, 4, 0, 2 * Math.PI); g.fill(); }
  });
  // The name in light blue italics, as over the valley front
  cell('name', (w, h) => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `italic bold ${Math.round(h * 0.62)}px Georgia, "Times New Roman", serif`;
    g.lineWidth = 6; g.strokeStyle = '#1d5d86'; g.strokeText('Youthpalace', w / 2, h * 0.52, w - 30);
    g.fillStyle = '#7fc4ec'; g.fillText('Youthpalace', w / 2, h * 0.52, w - 30);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  white: WHITE, cream: CREAM, slab: [0.6, 0.6, 0.56], tan: [0.34, 0.24, 0.14], rail: [0.52, 0.52, 0.5],
  boards: [0.2, 0.11, 0.05], dark: [0.06, 0.06, 0.065], orange: [0.55, 0.15, 0.05], pane: [0.03, 0.04, 0.05]
};
const FRONT = frontFrame();

// The highest ground along a stretch of a wall, half a metre out of it
function groundAlong(F, s0, s1) {
  let hi = -Infinity;
  const n = Math.max(1, Math.ceil((s1 - s0) / 2));
  for (let i = 0; i <= n; i++) hi = Math.max(hi, groundHeight(...onWall(F, s0 + ((s1 - s0) * i) / n, 0.5)));
  return hi;
}
/** The first floor whose windows clear the ground `hi` (its foot) */
export const firstFloorOver = (hi) => floorY(Math.max(0, Math.ceil((hi - WIN.lo - floorY(0)) / STOREY - 1e-9)));

// A piece of wall s0–s1 (m along F) from y0 to y1 into `bucket`: uv u from the wall's `mid`, v up the floors' grid of
// `line`; `half` the windows' reach (0: closed)
function wallQuad(B, F, s0, s1, y0, y1, { bucket = 'plaster', line = LINE, mid, half }) {
  if (y1 - y0 < 0.01 || s1 - s0 < 0.01) return;
  const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  const v = (y) => y - line + UP - (half ? 0 : CLOSED);
  B.quad(bucket, P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[s0 - mid, v(y0)], [s1 - mid, v(y0)], [s1 - mid, v(y1)], [s0 - mid, v(y1)]], { half });
}
// A run of wall with windows: closed under the first floor that clears the ground (judged every 12 m at most), windows
// from there up to `top`
function windowedRun(B, F, s0, s1, { mid, half, top = LINE, bucket = 'plaster', from = null }) {
  const n = Math.max(1, Math.ceil((s1 - s0) / 12));
  for (let i = 0; i < n; i++) {
    const a = s0 + ((s1 - s0) * i) / n, b = s0 + ((s1 - s0) * (i + 1)) / n;
    const fromY = Math.min(top, from ?? firstFloorOver(groundAlong(F, a, b) + 0.25));
    wallQuad(B, F, a, b, BASE, fromY, { bucket, mid, half: 0 });
    wallQuad(B, F, a, b, fromY, top, { bucket, mid, half });
  }
}
// Glass s0–s1 along F, `o` m before it, from y0 to y1 (uv in metres)
function glassQuad(B, F, s0, s1, o, y0, y1) {
  const P = (s, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  B.quad('glass', P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[s0, y0], [s1, y0], [s1, y1], [s0, y1]]);
}
// A light rail s0–s1 along F, `o` m before it (negative: inside), standing on y, h high
function rail(B, F, s0, s1, o, y, h) {
  B.box('trim', F, s0, s1, o - 0.03, o + 0.03, y + h - 0.05, y + h, C.rail);
  B.box('trim', F, s0, s1, o - 0.015, o + 0.015, y + h / 2 - 0.02, y + h / 2 + 0.02, C.rail);
  const n = Math.max(1, Math.round((s1 - s0) / 1.6));
  for (let i = 0; i <= n; i++) { const s = s0 + ((s1 - s0) * i) / n; B.box('trim', F, s - 0.025, s + 0.025, o - 0.025, o + 0.025, y, y + h, C.rail); }
}
// A board fence s0–s1 along F (the east block's roof terrace)
function boards(B, F, s0, s1, o, y, h) {
  B.box('trim', F, s0, s1, o - 0.04, o + 0.04, y + 0.05, y + h - 0.12, C.boards);
  B.box('trim', F, s0, s1, o - 0.05, o + 0.05, y + h - 0.12, y + h, C.white);
  const n = Math.max(1, Math.round((s1 - s0) / 2));
  for (let i = 0; i <= n; i++) { const s = s0 + ((s1 - s0) * i) / n; B.box('trim', F, s - 0.04, s + 0.04, o - 0.06, o + 0.06, y, y + h, C.white); }
}

// The main block: its walls (the loggias' back wall recessed, the west corner glazed up top), the roof slab with its eave
function buildMain(B) {
  const ring = MAIN_SD.map(([s, d]) => sd(s, d)), L = YOUTHPALACE.loggia, glassFrom = floorY(YOUTHPALACE.corner.floors[0]);
  const frames = ring.map((a, i) => wallFrame(a, ring[(i + 1) % ring.length]));
  const [corner, cornerSide, back, eastSide, eastFront, eastEnd, north, west] = frames;
  // the west corner bay's front: windows under its glazed floors
  windowedRun(B, corner, 0, corner.len, { mid: corner.len / 2, half: corner.len / 2, top: glassFrom });
  // the loggias' sides (the corner bay's and the east block's): closed
  for (const F of [cornerSide, eastSide]) wallQuad(B, F, 0, F.len, BASE, LINE, { mid: F.len / 2, half: 0 });
  // the loggias' back wall: closed behind the enclosed front, a French window in every bay of the four floors over it
  wallQuad(B, back, 0, back.len, BASE, floorY(L.floors[0]), { bucket: 'loggia', mid: back.len / 2, half: 0 });
  wallQuad(B, back, 0, back.len, floorY(L.floors[0]), LINE, { bucket: 'loggia', mid: back.len / 2, half: back.len / 2 });
  // the east block's front: closed behind the stair's strip, three columns of windows east of it
  const w0 = YOUTHPALACE.east.windows.s0 - YOUTHPALACE.east.s0;
  wallQuad(B, eastFront, 0, w0, BASE, LINE, { mid: 0, half: 0 });
  windowedRun(B, eastFront, w0, eastFront.len, { mid: (w0 + eastFront.len) / 2, half: (eastFront.len - w0) / 2 });
  // the east end and the hill side (guessed): windows in rows over the ground
  for (const F of [eastEnd, north]) windowedRun(B, F, 0, F.len, { mid: F.len / 2, half: F.len / 2 });
  // the west end: three columns of windows in its middle (behind the balconies), the corner bay glazed up top
  const cs = west.len - L.depth, wHalf = BAY + DOOR.half + 0.45;
  windowedRun(B, west, 0, cs, { mid: west.len / 2, half: wHalf });
  windowedRun(B, west, cs, west.len, { mid: west.len / 2, half: wHalf, top: glassFrom });
  // the corner bay's glazed floors: a white band at each floor's foot, glass over it, a post at the corner
  for (const k of YOUTHPALACE.corner.floors) {
    const y = floorY(k), y1 = k === 6 ? LINE : floorY(k + 1);
    for (const [F, s0, s1] of [[corner, 0, corner.len], [west, cs, west.len]]) {
      B.box('trim', F, s0, s1, 0, 0.08, y - 0.25, y + 0.95, C.white);
      glassQuad(B, F, s0, s1, 0.02, y + 0.95, y1 - 0.12);
      B.box('trim', F, s0, s1, 0, 0.06, y1 - 0.12, y1, C.white);
    }
  }
  B.box('trim', corner, -0.08, 0.12, -0.12, 0.08, glassFrom, LINE, C.white);
  B.box('trim', corner, corner.len - 0.2, corner.len, 0, 0.08, glassFrom, LINE, C.white);
  B.box('trim', west, cs, cs + 0.2, 0, 0.08, glassFrom, LINE, C.white);
  // the roof: a thin slab with a deep eave all round (its soffit the loggias' top ceiling)
  const R = YOUTHPALACE.roof;
  B.box('trim', FRONT, -R.eave, LEN + R.eave, -(D + R.eave), R.eave, R.y0, R.y1, C.white, { top: 'roof' });
  return { west };
}

// The enclosed front under the loggias: the plinth on the forecourt, the arcade (its arches from the atlas), the glazed
// floor over the east arcade
function buildFront(B) {
  const L = YOUTHPALACE.loggia, A = YOUTHPALACE.arcade, mid = (L.s0 + L.s1) / 2, top = floorY(L.floors[0]) - 0.25;
  for (const { k, s0, s1 } of loggiaBays()) {
    const west = A.west.bays.includes(k), fa = floorY(west ? A.west.floor : A.east.floor);
    const ribbon = !west ? floorY(A.ribbon) + 0.95 : top;
    wallQuad(B, FRONT, s0, s1, BASE, ribbon, { mid, half: 0 });
    if (!west) {
      glassQuad(B, FRONT, s0, s1, 0.01, ribbon, top);
      B.box('trim', FRONT, s0, s1, 0, 0.1, ribbon - 0.08, ribbon, C.white);
      B.box('trim', FRONT, s0, s0 + 0.12, 0, 0.08, ribbon, top, C.white);
    }
    B.decal(FRONT, s0, s1, 0.03, fa, fa + STOREY - 0.1, 'arch');
    // the arcade's floor band
    B.box('trim', FRONT, s0, s1, 0, 0.06, fa - 0.22, fa, C.white);
  }
}

// The loggias: a slab at each floor, a solid white parapet at its edge, thin posts between the bays up to the slab over
function buildLoggias(B) {
  const L = YOUTHPALACE.loggia, bays = loggiaBays();
  for (const k of L.floors) {
    const y = floorY(k), y1 = k === 6 ? LINE : floorY(k + 1) - 0.25;
    B.box('trim', FRONT, L.s0, L.s1, -L.depth, 0.05, y - 0.25, y, C.slab);
    B.box('trim', FRONT, L.s0, L.s1, -0.16, 0.05, y, y + L.parapet, C.white);
    B.box('trim', FRONT, L.s0, L.s1, -0.2, 0.08, y + L.parapet, y + L.parapet + 0.05, C.rail);
    for (const s of [...bays.map((b) => b.s0), L.s1]) B.box('trim', FRONT, Math.max(L.s0, s - 0.09), Math.min(L.s1, s + 0.09), -0.18, 0.0, y + L.parapet + 0.05, y1, C.white);
  }
}

// The east block: the stair's glazed strip, the oriel over two floors, the porch on the forecourt
function buildEastBlock(B) {
  const E = YOUTHPALACE.east, S = E.strip;
  B.box('trim', FRONT, S.s0 - 0.12, S.s1 + 0.12, 0, 0.05, S.y0 - 0.12, S.y1 + 0.12, C.white);
  glassQuad(B, FRONT, S.s0, S.s1, 0.06, S.y0, S.y1);
  for (let k = 2; k <= 7; k++) { const y = floorY(k); if (y > S.y0 && y < S.y1) B.box('trim', FRONT, S.s0, S.s1, 0.05, 0.12, y - 0.1, y + 0.1, C.white); }
  B.box('trim', FRONT, (S.s0 + S.s1) / 2 - 0.05, (S.s0 + S.s1) / 2 + 0.05, 0.05, 0.1, S.y0, S.y1, C.white);
  // the oriel: a cream box on a bracket, a window per floor, a small roof
  const O = E.oriel, sc = (E.windows.s0 + LEN) / 2, y0 = floorY(O.floors[0]) + 0.2, y1 = floorY(O.floors[1] + 1) - 0.3;
  B.box('trim', FRONT, sc - 1.2, sc + 1.2, 0, O.out - 0.1, y0 - 0.45, y0, C.white);
  B.box('trim', FRONT, sc - O.half, sc + O.half, 0, O.out, y0, y1, C.cream);
  B.box('trim', FRONT, sc - O.half - 0.15, sc + O.half + 0.15, 0, O.out + 0.15, y1, y1 + 0.16, C.white);
  for (const k of O.floors) {
    const f = floorY(k);
    B.box('trim', FRONT, sc - 0.95, sc + 0.95, O.out, O.out + 0.03, f + WIN.lo - 0.08, f + WIN.hi + 0.08, C.white);
    glassQuad(B, FRONT, sc - 0.85, sc + 0.85, O.out + 0.04, f + WIN.lo, f + WIN.hi);
  }
  // the porch: a cream box one floor high, a flat roof with an eave, a window and the door on its front
  const P = E.porch;
  let low = Infinity;
  for (const s of [P.s0, P.s1]) for (const o of [0, P.out]) low = Math.min(low, groundHeight(...onWall(FRONT, s, o)));
  const f0 = floorY(0), f1 = floorY(1);
  B.box('trim', FRONT, P.s0, P.s1, 0, P.out, low - 0.8, f1, C.cream);
  B.box('trim', FRONT, P.s0 - 0.3, P.s1 + 0.3, 0, P.out + 0.3, f1, f1 + 0.28, C.white, { top: 'roof' });
  B.box('trim', FRONT, P.s0 + 0.4, P.s0 + 2.8, P.out, P.out + 0.03, f0 + 0.82, f0 + 2.48, C.white);
  glassQuad(B, FRONT, P.s0 + 0.5, P.s0 + 2.7, P.out + 0.04, f0 + 0.9, f0 + 2.4);
  B.box('trim', FRONT, P.s1 - 1.9, P.s1 - 0.6, P.out, P.out + 0.04, Math.max(f0, low), f0 + 2.3, C.pane);
}

// The west end's balconies: a slab on brackets, white rails with tan panels on three sides
function buildWestBalconies(B, F) {
  const W = YOUTHPALACE.westBalconies, h = W.rail;
  for (const k of W.floors) {
    const y = floorY(k);
    B.box('trim', F, W.s0, W.s1, 0, W.out, y - 0.2, y, C.slab);
    for (let i = 0; i < 5; i++) { const s = W.s0 + 0.5 + ((W.s1 - W.s0 - 1) * i) / 4; B.box('trim', F, s - 0.1, s + 0.1, 0, W.out - 0.15, y - 0.55, y - 0.2, C.white); }
    // the front rail
    B.box('trim', F, W.s0, W.s1, W.out - 0.1, W.out, y + h - 0.08, y + h, C.white);
    B.box('trim', F, W.s0, W.s1, W.out - 0.08, W.out, y + 0.08, y + 0.16, C.white);
    B.box('trim', F, W.s0, W.s1, W.out - 0.06, W.out - 0.03, y + 0.16, y + h - 0.08, C.tan);
    const n = Math.round((W.s1 - W.s0) / 1.55);
    for (let i = 0; i <= n; i++) { const s = W.s0 + ((W.s1 - W.s0) * i) / n; B.box('trim', F, Math.max(W.s0, s - 0.04), Math.min(W.s1, s + 0.04), W.out - 0.09, W.out, y, y + h, C.white); }
    // the sides
    for (const s of [W.s0, W.s1 - 0.08]) {
      B.box('trim', F, s, s + 0.08, 0, W.out, y + h - 0.08, y + h, C.white);
      B.box('trim', F, s + 0.025, s + 0.055, 0, W.out - 0.06, y + 0.16, y + h - 0.08, C.tan);
    }
  }
}

// The attic and the penthouse: walls with windows, a coping, a flat roof; the name on the attic, the orange panel, the
// machine room, the rail round the attic's roof
function buildTop(B) {
  const [, attic, pent] = parts();
  for (const p of [attic, pent]) {
    const ring = p.sdRing.map(([s, d]) => sd(s, d)), y0 = p.id === 'attic' ? LINE : attic.top;
    ring.forEach((a, i) => {
      const F = wallFrame(a, ring[(i + 1) % ring.length]);
      // (the attic's valley front: windows up to the name, closed from there)
      if (p.id === 'attic' && i === 0) {
        const c = YOUTHPALACE.attic.clearFrom - p.sdRing[0][0];
        wallQuad(B, F, 0, c, y0, p.top, { line: p.line, mid: c / 2, half: c / 2 });
        wallQuad(B, F, c, F.len, y0, p.top, { line: p.line, mid: c, half: 0 });
        const N = YOUTHPALACE.attic.name, s0 = N.s0 - p.sdRing[0][0];
        B.decal(F, s0, s0 + N.s1 - N.s0, 0.04, N.y0, N.y1, 'name');
      } else wallQuad(B, F, 0, F.len, y0, p.top, { line: p.line, mid: F.len / 2, half: F.len / 2 });
      B.box('trim', F, -0.12, F.len + 0.12, -0.1, 0.12, p.top - 0.22, p.top + 0.06, C.white);
      if (p.id === 'attic') rail(B, F, 0.3, F.len - 0.3, -0.35, p.top + 0.06, YOUTHPALACE.fences.rail);
      if (p.id === 'penthouse' && i === 0) { const Pn = YOUTHPALACE.penthouse.panel; B.box('trim', F, Pn.s0, Pn.s1, 0, 0.05, y0 + 0.1, p.top - 0.3, C.orange); }
    });
    flatRoof(B, ring, p.top + 0.06);
  }
  const Mc = YOUTHPALACE.machine;
  B.box('trim', FRONT, Mc.s0, Mc.s1, -Mc.d1, -Mc.d0, pent.top, Mc.top, C.dark, { top: 'roof' });
}

// The fences on the main roof: a light rail round the terrace at the west end, boards round the east block's
function buildRoofFences(B, west) {
  const y = YOUTHPALACE.roof.y1, Fc = YOUTHPALACE.fences, A = YOUTHPALACE.attic.ring, E = YOUTHPALACE.east.s0;
  rail(B, west, 0.3, west.len - 0.3, -0.3, y, Fc.rail);
  rail(B, FRONT, 0.3, A[0][0] - 0.3, -0.3, y, Fc.rail);
  const back = wallFrame(sd(A[3][0], D), sd(0, D));
  rail(B, back, 0.3, back.len - 0.3, -0.3, y, Fc.rail);
  boards(B, FRONT, E + 0.2, LEN - 0.3, -0.3, y, Fc.boards);
  const east = wallFrame(sd(LEN, 0), sd(LEN, D));
  boards(B, east, 0.3, east.len - 0.3, -0.3, y, Fc.boards);
  const side = wallFrame(sd(E, 0), sd(E, A[0][1]));
  rail(B, side, 0.3, side.len - 0.1, 0.2, y, Fc.rail);
  const north = wallFrame(sd(LEN, D), sd(A[1][0], D));
  rail(B, north, 0.3, north.len - 0.1, -0.3, y, Fc.rail);
}

/**
 * Builds the Youthpalace into `scene`. Returns { group, colliders }: none of its own (the player's walls stand on the
 * block's and the porch's outline, registered above; the balconies hang over the meadow).
 */
export function buildYouthpalace(scene) {
  const root = new THREE.Group();
  root.name = 'Youthpalace';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: ['plaster', 'loggia'], name: 'Youthpalace' }), M = materials();
  const { west } = buildMain(B);
  buildFront(B);
  buildLoggias(B);
  buildEastBlock(B);
  buildWestBalconies(B, west);
  buildTop(B);
  buildRoofFences(B, west);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('youthpalace', { group: root, colliders: [] });
}
