import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, floor, fract, hash, max, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import { WALDHOTEL, bays, coveredTo, floorOver, footprints, onWall, outwardRing, part, topRing, wallFrame, wallStretches } from './waldhotel-data.js';

export { WALDHOTEL };

// The Waldhotel Davos rebuilt by hand (js/waldhotel-data.js), standing in for its swissBUILDINGS3D volume, which the
// streamed tiles drew as one white block with the town houses' windows: the long block bowing towards the valley, the
// east wing round its east end a storey lower and the low band before the bend, in white plaster. The front a grid of
// loggias (white piers and slabs, the shaded room behind with its French window, drawn by the wall's material from its
// uv: metres along the wall from its middle, metres up the floors' grid; the slabs, the piers' faces and the rails'
// light glass panels standing out of it); a column of balconies at the front's west end and the east wing's balconies
// standing out of its long front; windows in pale frames on the other sides; the ground floor's glazing on the forecourt
// with the entrance under its canopy, the band's glazing under awnings, the garden floor under it where the ground falls
// away; the glazed top storey set back behind a glass rail under a thin roof slab, the name in grey letters on a frame
// over it. Six meshes: the plaster, the loggias, the glass, the roofs, the trim (one vertex-coloured mesh) and the
// letters (one canvas atlas). The hotel's hanging sign (js/shops.js) gives way to its own name.

excludeBuildings([WALDHOTEL.exclude]);
SHOP_EXCLUSIONS.add(WALDHOTEL.osm);
// (the player's walls on the surveyed volumes, all three standing on the ground, not on OSM's outline: js/landmarks.js)
SURVEYED_FOOTPRINTS.set(WALDHOTEL.osm, footprints());

const STOREY = WALDHOTEL.storey, BAY = WALDHOTEL.bay;
const FIRST = WALDHOTEL.first, GROUND = WALDHOTEL.ground, GARDEN = WALDHOTEL.garden, GLASS_TOP = WALDHOTEL.glassTop;
// v of a wall: metres up the floors' grid (a floor's foot at every multiple of STOREY, `foot` at 40 of them); closed
// walls carry v − CLOSED
const UP = 40 * STOREY;
const CLOSED = 300 * STOREY;
// A window in its storey (m up from the floor's foot) and its half width; a loggia's opening between its piers
const WIN = { lo: 0.95, hi: 2.5, half: 0.6 };
const LOGGIA = { half: 0.85, pier: 0.18, slab: 0.26, door: 0.78, doorHi: 2.45, rail: 1.1 };
// The ground floor's windows on the plain walls: a row on a grid of its own (its foot here), the rest of it closed
const GF_FOOT = GROUND + 0.6, GF_TOP = GF_FOOT + STOREY;

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const PLASTER = [0.6, 0.59, 0.55], FRAME = [0.42, 0.43, 0.42];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.3, 0.3, 0.29], 0.92);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a lit band per floor at night, js/landmark-buildings.js SIMPLE_SKINS)
    M.plaster = SIMPLE_SKINS.windowed([0.55, 0.54, 0.505], STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.9, 0.4, { bay: BAY, half: WIN.half });
    M.loggia = SIMPLE_SKINS.windowed([0.5, 0.49, 0.46], STOREY, (LOGGIA.slab + 0.2) / STOREY, LOGGIA.doorHi / STOREY, 0.9, 0.3, { bay: BAY, half: LOGGIA.door });
    M.glass = SIMPLE_SKINS.glow([0.1, 0.13, 0.14], 0.1, 0.8, [1.0, 0.84, 0.62], 0.45);
    return M;
  }
  const U = uv().x, V = uv().y;
  const near = fade(140, 420), fine = fade(25, 80);
  const glow = nightGlow();
  const wall = mix(vec3(...PLASTER).mul(0.93), vec3(...PLASTER).mul(1.04), worldNoise(0.3));
  const glassC = mix(vec3(0.02, 0.028, 0.034), vec3(0.08, 0.1, 0.11), worldNoise(0.07));
  // (a hotel: rooms lit here and there in the evening, fewer towards midnight)
  const rooms = (bay, storey, half, seed) => litWindow(bay, storey.add(half.mul(3.3)), seed, { share: 0.4, late: 0.1, tone: twoTones([1.0, 0.76, 0.48], [0.95, 0.9, 0.8], 0.7) });
  // The plain walls: white plaster, a window per bay and floor in a pale frame with a post in its middle, a sill under
  // it; a curtain drawn in some
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: WIN.half });
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: WIN.half, lo: WIN.lo, hi: WIN.hi, sill: { half: WIN.half + 0.06, lo: WIN.lo - 0.07, hi: WIN.lo } });
    const win = sunk.win;
    const post = smoothstep(0.035, 0.02, abs(sunk.u));
    const pane = sunk.rect(WIN.half - 0.07, WIN.lo + 0.07, WIN.hi - 0.07).mul(float(1).sub(post.mul(near))).mul(open);
    const sill = sunk.flat(rect(WIN.half + 0.06, WIN.lo - 0.07, WIN.lo).mul(open).mul(near));
    const stain = rect(WIN.half, WIN.lo - 0.7, WIN.lo - 0.07, 0.2).mul(open).mul(0.04);
    const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(half.mul(13.1)));
    const drawn = step(0.6, id).mul(mix(float(0.35), float(0.9), step(0.86, id)));
    const curtain = step(float(WIN.hi - 0.07).sub(drawn.mul(WIN.hi - WIN.lo - 0.14)), sunk.v).mul(pane).mul(near);
    let c = mix(wall.mul(float(1).sub(stain)), vec3(0.52, 0.52, 0.5), sill);
    c = mix(c, vec3(...FRAME), win);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.5, 0.48, 0.44), curtain);
    sunk.finish(m, c, vec3(0.52, 0.52, 0.5));
    const shiny = pane.mul(float(1).sub(curtain));
    m.roughnessNode = mix(float(0.92), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.55);
    m.emissiveNode = rooms(bay, storey, half, 41).mul(pane).mul(mix(float(1), float(0.45), curtain)).mul(glow.mul(1.1));
    sunk.mirror(m, shiny, id);
    M.plaster = m;
  }
  // The loggias: white piers at the bays' edges and the slab at each floor's foot (their faces stand out as trim); the
  // room's wall behind, in shade and darker still under the slab over it; a French window in a pale frame in its middle
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: LOGGIA.half });
    const hole = rect(BAY / 2 - LOGGIA.pier, LOGGIA.slab, STOREY + 0.1, 0.01).mul(open);
    const shade = mix(float(0.62), float(0.4), smoothstep(STOREY - 0.9, STOREY - 0.05, fv));
    const back = mix(vec3(0.5, 0.5, 0.48), vec3(0.47, 0.5, 0.5), worldNoise(0.2)).mul(shade);
    const door = rect(LOGGIA.door, LOGGIA.slab + 0.05, LOGGIA.doorHi).mul(open);
    const post = smoothstep(0.035, 0.02, abs(bu)).max(smoothstep(0.035, 0.02, abs(bu.abs().sub(LOGGIA.door * 0.5))));
    const pane = rect(LOGGIA.door - 0.06, LOGGIA.slab + 0.11, LOGGIA.doorHi - 0.06).mul(float(1).sub(post.mul(near))).mul(open);
    const id = hash(bay.mul(29.3).add(storey.mul(71.9)).add(half.mul(17.7)));
    const drawn = step(0.55, id).mul(mix(float(0.3), float(0.85), step(0.85, id)));
    const curtain = step(float(LOGGIA.doorHi - 0.06).sub(drawn.mul(LOGGIA.doorHi - LOGGIA.slab - 0.2)), fv).mul(pane).mul(near);
    // (the slab's soffit: a darker line just under the next floor's slab; the joint at a floor's foot, near only)
    const soffit = smoothstep(STOREY - 0.12, STOREY - 0.04, fv).mul(hole).mul(fine).mul(0.25);
    let c = mix(wall, back, hole);
    c = mix(c, vec3(...FRAME).mul(shade.add(0.3)), door);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.42, 0.4, 0.36).mul(shade.add(0.25)), curtain);
    c = c.mul(float(1).sub(soffit));
    m.colorNode = c;
    const shiny = pane.mul(float(1).sub(curtain));
    m.roughnessNode = mix(float(0.92), float(0.15), shiny);
    m.metalnessNode = shiny.mul(0.45);
    m.emissiveNode = rooms(bay, storey, half, 53).mul(pane).mul(mix(float(1), float(0.45), curtain)).mul(glow.mul(1.1));
    M.loggia = m;
  }
  // The glazing (the ground floor's, the band's, the top storey's): pale aluminium mullions every 1.4 m, a transom 2.6 m
  // up; lit at night, the lobby and the lounge brighter than the rooms
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.8 });
    const mu = abs(fract(U.div(1.4)).sub(0.5));
    const frame = smoothstep(0.46, 0.48, mu).max(smoothstep(0.045, 0.025, abs(V.sub(2.6)))).mul(near.mul(0.85).add(0.15));
    const paneId = hash(floor(U.div(1.4)).mul(13.1).add(step(2.6, V).mul(7.3)).add(floor(V.div(4)).mul(3.1)));
    m.colorNode = mix(mix(vec3(0.05, 0.065, 0.075), vec3(0.13, 0.15, 0.16), paneId), vec3(...FRAME), frame);
    m.roughnessNode = mix(float(0.1), float(0.5), frame);
    m.metalnessNode = mix(float(0.8), float(0.4), frame);
    m.emissiveNode = vec3(1.0, 0.85, 0.64).mul(float(1).sub(frame)).mul(max(float(0.12), step(0.55, paneId).mul(0.55))).mul(glow);
    M.glass = m;
  }
  return M;
}

// --- The name: one canvas atlas ------------------------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 256];
export const ATLAS = {
  name: [0, 0, 1024, 136] // the letters on the roof (15 × 2 m)
};

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // the name in plain standing letters: grey metal, a darker edge
  cell('name', (w, h) => {
    g.font = `bold ${Math.round(h * 0.84)}px Helvetica, Arial, sans-serif`;
    if ('letterSpacing' in g) g.letterSpacing = '6px';
    g.lineWidth = 4; g.strokeStyle = '#5c6166'; g.fillStyle = '#b9bdc1';
    g.strokeText('WALDHOTEL DAVOS', w / 2, h * 0.54, w - 12);
    g.fillText('WALDHOTEL DAVOS', w / 2, h * 0.54, w - 12);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  white: [0.62, 0.615, 0.58], slab: [0.58, 0.575, 0.54], glassRail: [0.36, 0.42, 0.44], rail: [0.45, 0.46, 0.46], frame: FRAME,
  steel: [0.2, 0.21, 0.22], awning: [0.44, 0.44, 0.42], coping: [0.5, 0.5, 0.48], step: [0.32, 0.32, 0.31], door: [0.08, 0.085, 0.09]
};

// The highest ground along a stretch of wall (s0 to s1 m along it), half a metre out of it
function groundAlong(F, s0, s1) {
  let hi = -Infinity;
  const n = Math.max(1, Math.ceil((s1 - s0) / 0.8));
  for (let i = 0; i <= n; i++) hi = Math.max(hi, groundHeight(...onWall(F, s0 + ((s1 - s0) * i) / n, 0.5)));
  return hi;
}

// A band of wall from y0 to y1, s0 to s1 m along it: windowed on the grid whose floors stand on `foot` (u from the
// stretch's middle `mid`, its half `half`), or closed
function band(B, F, bucket, s0, s1, y0, y1, { foot = FIRST, mid = 0, half = 0 } = {}) {
  if (y1 - y0 < 0.01 || s1 - s0 < 0.01) return;
  const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  const v = (y) => y - foot + UP - (half ? 0 : CLOSED);
  B.quad(bucket, P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[s0 - mid, v(y0)], [s1 - mid, v(y0)], [s1 - mid, v(y1)], [s0 - mid, v(y1)]], { half });
}
// Glazing from y0 to y1 (uv: metres along the wall, metres up from the ground floor's foot)
function glazing(B, F, s0, s1, y0, y1) {
  if (y1 - y0 < 0.01) return;
  const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  B.quad('glass', P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[s0, y0 - GROUND], [s1, y0 - GROUND], [s1, y1 - GROUND], [s0, y1 - GROUND]]);
}

// A stretch cut into pieces a bay wide (at the bays' edges, laid out from its middle), each with its own ground
function pieces(st) {
  const len = st.to - st.from, mid = (st.from + st.to) / 2, cuts = [st.from];
  for (let k = -Math.ceil(len / BAY); k <= Math.ceil(len / BAY); k++) {
    const s = mid + (k + 0.5) * BAY;
    if (s > st.from + 0.3 && s < st.to - 0.3) cuts.push(s);
  }
  cuts.push(st.to);
  return cuts.slice(1).map((s1, i) => [cuts[i], s1]);
}

// The loggias' faces in a piece: the slab's edge at each floor, the rail's glass panel and handrail, the piers' faces
function loggiaTrim(B, F, s0, s1, open, floors, y1) {
  for (const c of open) {
    if (c < s0 - 0.01 || c > s1 + 0.01) continue;
    const e0 = c - BAY / 2, e1 = c + BAY / 2;
    for (const y of floors) {
      B.box('trim', F, e0, e1, 0, 0.16, y - 0.02, y + LOGGIA.slab, C.slab, { top: 'roof' });
      if (y + LOGGIA.rail > y1 - 0.2) continue;
      B.box('trim', F, e0 + LOGGIA.pier, e1 - LOGGIA.pier, 0.04, 0.08, y + LOGGIA.slab, y + LOGGIA.rail - 0.05, C.glassRail);
      B.box('trim', F, e0 + LOGGIA.pier, e1 - LOGGIA.pier, 0.02, 0.1, y + LOGGIA.rail - 0.05, y + LOGGIA.rail, C.rail);
    }
    if (!floors.length) continue;
    B.box('trim', F, e0, e0 + LOGGIA.pier, 0, 0.12, floors[0], y1, C.white);
    B.box('trim', F, e1 - LOGGIA.pier, e1, 0, 0.12, floors[0], y1, C.white);
  }
}

// The balconies standing out of a front: a slab, the glass panels on three sides, the handrail
function balconies(B, F, s0, s1, open, floors, y1) {
  const Bc = WALDHOTEL.balcony, w = Bc.half, o = Bc.out, r = Bc.rail;
  for (const c of open) {
    if (c < s0 - 0.01 || c > s1 + 0.01) continue;
    for (const y of floors) {
      if (y + r > y1 - 0.3) continue;
      B.box('trim', F, c - w, c + w, 0, o, y - 0.22, y, C.slab, { top: 'roof' });
      B.box('trim', F, c - w + 0.04, c + w - 0.04, o - 0.07, o - 0.03, y + 0.05, y + r - 0.05, C.glassRail);
      for (const e of [c - w + 0.02, c + w - 0.06]) B.box('trim', F, e, e + 0.04, 0, o - 0.07, y + 0.05, y + r - 0.05, C.glassRail);
      B.box('trim', F, c - w, c + w, o - 0.08, o, y + r - 0.05, y + r, C.rail);
    }
  }
}

// The awnings over the band's glazing: a sloping blind a bay wide over each piece
function awning(B, F, s0, s1) {
  const P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  const a0 = s0 + 0.08, a1 = s1 - 0.08, yTop = GLASS_TOP - 0.05, yLow = GLASS_TOP - 0.75, out = 1.2;
  if (a1 - a0 < 0.8) return;
  B.quad('trim', P(a0, out, yLow), P(a1, out, yLow), P(a1, 0, yTop), P(a0, 0, yTop), undefined, { colour: C.awning });
  B.quad('trim', P(a1, out, yLow), P(a0, out, yLow), P(a0, 0, yTop), P(a1, 0, yTop), undefined, { colour: C.awning });
  B.box('trim', F, a0, a1, out - 0.03, out, yLow - 0.18, yLow, C.awning);
}

// A volume: each wall in stretches (the fronts and the plain wall), each stretch in pieces a bay wide, each piece from
// the base (or from the top of a part before it) up: a closed plinth, the garden floor where the ground lies low, the
// ground floor (glazed on the fronts and the band), the hotel's floors; the coping, the roof
function buildPart(B, p, top = p.top) {
  const ring = outwardRing(p.ring), glazedBand = !!p.glazed;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    let shown = false;
    for (const st of wallStretches(a, b)) {
      const mid = (st.from + st.to) / 2, len = st.to - st.from;
      const front = st.kind !== 'plain' || glazedBand, bucket = st.kind === 'loggia' ? 'loggia' : 'plaster';
      const open = len >= 2.4 ? (st.kind === 'loggia' ? bays(len, BAY, len / 2, LOGGIA.half) : bays(len, BAY, len / 2, WIN.half)).map((s) => st.from + s) : [];
      const half = open.length ? len / 2 : 0;
      for (const [s0, s1] of pieces(st)) {
        // (hidden only as high as the lowest part before it: a piece may reach past the corner of the part in front)
        const yb = Math.max(WALDHOTEL.base, Math.min(...[s0 + 0.1, (s0 + s1) / 2, s1 - 0.1].map((s) => coveredTo(p, ...onWall(F, s, 0.3)))));
        if (yb >= top - 0.01) continue;
        shown = true;
        const hi = groundAlong(F, s0, s1) + 0.25;
        const clip = (y) => Math.min(top, Math.max(yb, y));
        const put = (bk, y0, y1, opt) => band(B, F, bk, s0, s1, clip(y0), clip(y1), opt);
        // the garden floor's windows where the ground lies under them, a closed plinth under all
        const garden = hi < GARDEN + WIN.lo;
        put('plaster', WALDHOTEL.base, garden ? GARDEN : GROUND);
        if (garden) put('plaster', GARDEN, GROUND, { foot: GARDEN, mid, half });
        // the ground floor: glazed on the fronts, a row of windows on the plain walls, closed where the ground stands high
        if (front && GLASS_TOP - Math.max(GROUND + 0.2, hi) >= 1.6) {
          const g0 = Math.max(GROUND + 0.2, hi);
          put('plaster', GROUND, g0);
          if (clip(g0) < clip(GLASS_TOP)) glazing(B, F, s0, s1, clip(g0), clip(GLASS_TOP));
          put('plaster', GLASS_TOP, FIRST);
          if (glazedBand && yb < GLASS_TOP) awning(B, F, s0, s1);
        } else if (!front && hi < GF_FOOT + WIN.lo) {
          put('plaster', GROUND, GF_FOOT);
          put('plaster', GF_FOOT, GF_TOP, { foot: GF_FOOT, mid, half });
          put('plaster', GF_TOP, FIRST);
        } else put('plaster', GROUND, FIRST);
        if (top <= FIRST) continue;
        // the hotel's floors, from the first whose windows stand clear of the ground
        const from = Math.max(FIRST, floorOver(hi - WIN.lo));
        put(bucket, FIRST, from);
        put(bucket, from, top, { mid, half });
        const floors = [];
        for (let y = from; y < top - 1.2; y += STOREY) if (y >= yb - 0.01) floors.push(y);
        if (st.kind === 'loggia') loggiaTrim(B, F, s0, s1, open, floors, top);
        if (st.kind === 'balcony') balconies(B, F, s0, s1, open, floors, top);
      }
    }
    // the coping over the wall (none where the top storey rises flush over it)
    if (shown && top === p.top) B.box('trim', F, -0.05, F.len + 0.05, -0.25, 0.08, top - 0.15, top + 0.12, C.coping, { top: 'roof' });
  }
  flatRoof(B, ring, top);
}

// The main block's top storey: glazed where it stands back from the front (a glass rail along the terrace's edge before
// it), the plain walls' windows where it rises flush; the roof's thin slab standing out over all, its soffit
function buildTop(B) {
  const T = WALDHOTEL.top, outer = outwardRing(part('main').ring), { ring, set } = topRing(), n = ring.length;
  for (let i = 0; i < n; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % n]);
    if (F.len < 0.05) continue;
    if (set[i]) glazing(B, F, 0, F.len, T.y0, T.y1);
    else band(B, F, 'plaster', 0, F.len, T.y0, T.y1, { mid: F.len / 2, half: F.len >= 2.4 ? F.len / 2 : 0 });
    // (the terrace's rail on the outer wall)
    const O = wallFrame(outer[i], outer[(i + 1) % n]);
    if (set[i] && O.len > 0.3) {
      B.box('trim', O, 0, O.len, -0.1, -0.05, T.y0, T.y0 + 1.0, C.glassRail);
      B.box('trim', O, 0, O.len, -0.12, -0.03, T.y0 + 1.0, T.y0 + 1.05, C.rail);
      B.box('trim', O, -0.02, O.len + 0.02, -0.02, 0.1, T.y0 - 0.25, T.y0 + 0.06, C.white, { top: 'roof' });
    }
  }
  // the slab: its edge 0.35 m out of the outer walls, its top, its soffit facing down
  const y0 = T.y1, y1 = part('main').top;
  for (let i = 0; i < n; i++) {
    const O = wallFrame(outer[i], outer[(i + 1) % n]);
    if (O.len > 0.05) B.box('trim', O, -0.35, O.len + 0.35, -0.02, 0.35, y0, y1, C.white, { top: 'roof' });
  }
  flatRoof(B, outer, y1);
  const contour = outer.map(([x, z]) => new THREE.Vector2(x, z));
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const p = [outer[a], outer[b], outer[c]].map((q) => [q[0], y0, q[1]]);
    const up = (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]) > 0;
    const t = up ? [p[0], p[2], p[1]] : p;
    B.tri('trim', t[0], t[1], t[2], undefined, { colour: C.white });
  }
}

// The entrance on the long front: the doors' frames in the glazing, the step, the canopy over them
function buildEntrance(B) {
  const E = WALDHOTEL.entrance, F = wallFrame(E.a, E.b), K = E.canopy;
  const g = groundHeight(...onWall(F, E.s, 1.0)), foot = Math.max(GROUND, g);
  for (let s = E.s - E.w / 2; s <= E.s + E.w / 2 + 0.01; s += E.w / 4) B.box('trim', F, s - 0.05, s + 0.05, 0, 0.1, foot, foot + 2.5, C.door);
  B.box('trim', F, E.s - E.w / 2 - 0.05, E.s + E.w / 2 + 0.05, 0, 0.1, foot + 2.45, foot + 2.6, C.door);
  B.box('trim', F, E.s - E.w / 2 - 0.6, E.s + E.w / 2 + 0.6, 0, 1.6, Math.min(g, foot) - 0.6, foot + 0.12, C.step);
  B.box('trim', F, E.s - K.w / 2, E.s + K.w / 2, 0, K.out, K.y, K.y + K.thick, C.white, { top: 'roof' });
  B.box('trim', F, E.s - K.w / 2, E.s + K.w / 2, K.out - 0.05, K.out, K.y - 0.08, K.y, C.steel);
}

// The name on the roof: the letters on both faces of a thin plane, a frame of steel behind them
function buildName(B) {
  const N = WALDHOTEL.name, F = wallFrame(N.a, N.b), top = part('main').top;
  const y0 = top + N.lift, y1 = y0 + N.h, o = -N.back, s0 = N.s, s1 = N.s + N.w;
  B.decal(F, s0, s1, o, y0, y1, 'name');
  const [bx, bz] = onWall(F, s1, o - 0.02);
  B.decal({ a: [bx, bz], u: [-F.u[0], -F.u[1]], n: [-F.n[0], -F.n[1]] }, 0, N.w, 0, y0, y1, 'name', { mirror: true });
  for (const y of [y0 + 0.35, y1 - 0.45]) B.box('trim', F, s0 + 0.2, s1 - 0.2, o - 0.2, o - 0.12, y - 0.05, y + 0.05, C.steel);
  for (let s = s0 + 0.5; s <= s1 - 0.4; s += (N.w - 1) / 5) {
    B.box('trim', F, s - 0.05, s + 0.05, o - 0.22, o - 0.12, top, y1 - 0.3, C.steel);
    B.box('trim', F, s - 0.05, s + 0.05, o - 1.4, o - 0.12, top, top + 0.1, C.steel);
  }
}

/**
 * Builds the Waldhotel into `scene`. Returns { group, colliders }: no colliders of its own (its three volumes stand on
 * the ground and are registered as the player's outlines; the canopy hangs over the forecourt out of reach).
 */
export function buildWaldhotel(scene) {
  const root = new THREE.Group();
  root.name = 'Waldhotel Davos';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: ['plaster', 'loggia'], name: 'Waldhotel' }), M = materials();
  buildPart(B, part('main'), WALDHOTEL.top.y0);
  buildPart(B, part('east'));
  buildPart(B, part('band'));
  buildTop(B);
  buildEntrance(B);
  buildName(B);
  M.decal = decalMaterial(atlasTexture(), { roughness: 0.4 });
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('waldhotel', { group: root, colliders: [] });
}
