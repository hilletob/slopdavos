import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, fract, hash, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import { SCHATZALP, frontFrame, galleryStretch, groundOutlines, onFront, onWall, outwardRing, porchStretch, wallFrame } from './schatzalp-data.js';

export { SCHATZALP };

// The Berghotel Schatzalp rebuilt by hand (js/schatzalp-data.js), standing in for its swissBUILDINGS3D volumes, which
// the streamed tiles drew as white blocks with the town houses' windows: the surveyed volumes in cream plaster, a
// window in a white frame in every bay of every floor (drawn by the wall's material from its uv: metres along the wall
// from its middle, metres up the floors' grid; the ground floor's arched), the long front towards the valley with the
// sanatorium's lying halls over its four upper floors (the wall with its tall doors set back behind white slabs, posts
// and railings), the end pavilions flush, the two white porches, the lettering on the middle part's parapet, the attic
// floor over it, two flags on the roof. Six meshes: the walls, the halls' back wall, the roofs, the trim (one
// vertex-coloured mesh), the railings' bars and the decals (one canvas atlas).

excludeBuildings(SCHATZALP.exclude);
// (the player's walls on the surveyed volumes and the porches, not on OSM's outline, which stood up to 1.1 m off them:
// js/landmarks.js)
SURVEYED_FOOTPRINTS.set(SCHATZALP.osm, groundOutlines());
// (the name is on its parapet: no generic sign from js/shops-data.js)
SHOP_EXCLUSIONS.add(SCHATZALP.osm);

const BAY = SCHATZALP.front.bay;
const STOREY = SCHATZALP.storey;
// v of a wall: metres up the floors' grid, the block's top floor's ceiling (SCHATZALP.line) at 40 storeys (the ground
// floor the 35th); closed walls carry v − CLOSED
const UP = 40 * STOREY;
const CLOSED = 300 * STOREY;
const GROUND = Math.round((SCHATZALP.foot - SCHATZALP.line + UP) / STOREY);
const vOf = (y) => y - SCHATZALP.line + UP;
// A window in its storey (m up from the floor's foot) and its half width; the ground floor's arch (its sides up to
// `spring`, the round head over it); the lying halls' doors
const WIN = { lo: 0.95, hi: 2.55, half: 0.6 };
const ARCH = { lo: 0.55, spring: 2.4 };
const DOOR = { lo: 0.12, hi: 2.62, half: 0.55 };
const FLOORS = [1, 2, 3, 4].map((k) => SCHATZALP.foot + k * STOREY); // the lying halls' floors

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const PLASTER = [0.47, 0.4, 0.25], SHADED = [0.4, 0.34, 0.21], WHITE = [0.6, 0.6, 0.58];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.27, 0.27, 0.26], 0.92);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a lit band per floor at night, js/landmark-buildings.js SIMPLE_SKINS)
    M.plaster = SIMPLE_SKINS.windowed([0.44, 0.38, 0.24], STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.9, 0.35, { bay: BAY, half: WIN.half });
    M.loggia = SIMPLE_SKINS.windowed([0.36, 0.31, 0.2], STOREY, DOOR.lo / STOREY, DOOR.hi / STOREY, 0.9, 0.35, { bay: BAY, half: DOOR.half });
    M.rail = SIMPLE_SKINS.plain(WHITE, 0.8, 0, { transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false });
    return M;
  }
  const near = fade(140, 420), fine = fade(25, 80);
  const glow = nightGlow();
  const tone = twoTones([1.0, 0.74, 0.44], [1.0, 0.86, 0.64], 0.6);
  const glassC = mix(vec3(0.02, 0.026, 0.03), vec3(0.07, 0.085, 0.1), worldNoise(0.07));
  // Cream plaster with a window per bay and floor: a white frame, a post in its middle and a rail across its upper part,
  // a light sill; on the ground floor tall arched windows; curtains drawn in some; hotel rooms lit here and there
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { half, bay, bu, storey, fv, open } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: WIN.half });
    const isG = step(abs(storey.sub(GROUND)), 0.5);
    const lo = mix(float(WIN.lo), float(ARCH.lo), isG);
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: WIN.half, lo, hi: mix(float(WIN.hi), float(ARCH.spring + WIN.half), isG), arch: isG, sill: { half: WIN.half + 0.08, lo: lo.sub(0.09), hi: lo } });
    const win = sunk.win, inner = sunk.shape(0.08);
    const rail = mix(float(WIN.hi - 0.55), float(ARCH.spring), isG);
    const bars = smoothstep(0.04, 0.025, abs(sunk.u)).max(smoothstep(0.035, 0.02, abs(sunk.v.sub(rail))));
    const pane = inner.mul(float(1).sub(bars.mul(near)));
    const sill = sunk.flat(rectSill(bu, fv, lo).mul(open).mul(near));
    const wall = mix(vec3(...PLASTER).mul(0.92), vec3(...PLASTER).mul(1.05), worldNoise(0.3)).mul(float(1).sub(smoothstep(0.04, 0.015, fv).mul(fine).mul(0.07)));
    const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(half.mul(13.1)));
    const drawn = step(0.62, id).mul(mix(float(0.35), float(0.9), step(0.85, id)));
    const blind = step(rail.sub(drawn.mul(rail.sub(lo))), sunk.v).mul(step(sunk.v, rail)).mul(pane).mul(near);
    let c = mix(wall, vec3(...WHITE).mul(0.9), sill);
    c = mix(c, vec3(...WHITE), win);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.5, 0.47, 0.4), blind);
    sunk.finish(m, c, vec3(...WHITE).mul(0.9));
    const shiny = pane.mul(float(1).sub(blind));
    m.roughnessNode = mix(float(0.92), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.5);
    m.emissiveNode = litWindow(bay, storey.add(half.mul(3.3)), 23, { share: 0.32, late: 0.08, tone }).mul(pane).mul(mix(float(1), float(0.45), blind)).mul(glow.mul(1.1));
    sunk.mirror(m, shiny, id);
    M.plaster = m;
  }
  // The lying halls' back wall: plaster in the shade, a tall door per bay (white frame, glazed leaves, a transom),
  // the ceiling's shadow at the top of each floor
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { half, bay, bu, storey, fv, open } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: DOOR.half });
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: DOOR.half, lo: DOOR.lo, hi: DOOR.hi });
    const door = sunk.win;
    const bars = smoothstep(0.04, 0.025, abs(sunk.u)).max(smoothstep(0.035, 0.02, abs(sunk.v.sub(DOOR.hi - 0.5))));
    const pane = sunk.rect(DOOR.half - 0.08, DOOR.lo + 0.1, DOOR.hi - 0.08).mul(float(1).sub(bars.mul(near))).mul(open);
    const shade = smoothstep(STOREY - 0.9, STOREY - 0.1, fv).mul(0.25).add(smoothstep(0.3, 0, fv).mul(0.1));
    const wall = mix(vec3(...SHADED).mul(0.94), vec3(...SHADED).mul(1.04), worldNoise(0.3)).mul(float(1).sub(shade));
    const id = hash(bay.mul(41.3).add(storey.mul(17.9)).add(half.mul(7.7)));
    const curtain = step(0.7, id).mul(pane).mul(near);
    let c = mix(wall, vec3(...WHITE).mul(0.85), door);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.52, 0.48, 0.4), curtain);
    sunk.finish(m, c);
    const shiny = pane.mul(float(1).sub(curtain));
    m.roughnessNode = mix(float(0.92), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.5);
    m.emissiveNode = litWindow(bay, storey.add(half.mul(2.1)), 29, { share: 0.3, late: 0.08, tone }).mul(pane).mul(mix(float(1), float(0.5), curtain)).mul(glow.mul(1.1));
    sunk.mirror(m, shiny, id);
    M.loggia = m;
  }
  // The railings' bars: white balusters 14 cm apart, from 8 m on fading into a veil (no shimmer)
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.75, metalness: 0, transparent: true, side: THREE.DoubleSide, depthWrite: false });
    const U = uv().x, V = uv().y;
    const bars = smoothstep(0.03, 0.018, abs(fract(U.div(0.14)).sub(0.5)).mul(0.14))
      .max(smoothstep(0.03, 0.015, abs(V.sub(0.5))))
      .max(smoothstep(0.1, 0.07, V));
    m.colorNode = vec3(...WHITE);
    m.opacityNode = mix(float(0.38), bars, fade(8, 28));
    M.rail = m;
  }
  return M;
}
// A light sill under a window (its foot at `lo`)
const rectSill = (bu, fv, lo) => smoothstep(WIN.half + 0.1, WIN.half + 0.08, abs(bu)).mul(smoothstep(lo.sub(0.1), lo.sub(0.09), fv)).mul(smoothstep(lo.add(0.012), lo, fv));

// --- The lettering, the flags and the doors: one canvas atlas ------------------------------------------------------------
const ATLAS_SIZE = [1024, 192];
export const ATLAS = {
  name: [0, 0, 1024, 60],
  flag: [0, 64, 128, 128],
  door: [136, 64, 96, 128]
};

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  // The name in spaced capitals, dark bronze on the cream parapet
  cell('name', (w, h) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#4a3618';
    g.font = `bold ${Math.round(h * 0.8)}px Georgia, "Times New Roman", serif`;
    const t = 'BERGHOTEL  SCHATZALP'.split('');
    t.forEach((ch, i) => g.fillText(ch, (i + 0.5) * w / t.length, h * 0.54));
  });
  cell('flag', (w, h) => {
    g.fillStyle = '#d5171c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.fillRect(w * 0.4, h * 0.19, w * 0.2, h * 0.62); g.fillRect(w * 0.19, h * 0.4, w * 0.62, h * 0.2);
  });
  // The porch's door: two glazed leaves of dark timber under a fanlight, an arched head
  cell('door', (w, h) => {
    const r = w / 2;
    g.fillStyle = '#efe9dc';
    g.beginPath(); g.moveTo(0, h); g.lineTo(0, r); g.arc(r, r, r, Math.PI, 0); g.lineTo(w, h); g.closePath(); g.fill();
    const i = 7, ri = r - i;
    g.fillStyle = '#3a2614';
    g.beginPath(); g.moveTo(i, h); g.lineTo(i, r); g.arc(r, r, ri, Math.PI, 0); g.lineTo(w - i, h); g.closePath(); g.fill();
    g.fillStyle = '#1b2228';
    g.beginPath(); g.moveTo(i + 5, r); g.arc(r, r, ri - 5, Math.PI, 0); g.closePath(); g.fill();
    for (const x0 of [i + 6, r + 3]) g.fillRect(x0, r + 8, r - i - 9, h * 0.42);
    g.fillStyle = '#3a2614'; g.fillRect(r - 2, i, 4, r - i);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = { white: WHITE, slab: [0.55, 0.55, 0.53], cornice: [0.56, 0.55, 0.52], coping: [0.33, 0.33, 0.32], step: [0.34, 0.33, 0.31], pole: [0.55, 0.56, 0.57] };

// The highest ground half a metre before a wall
function groundAlong(F) {
  let hi = -Infinity;
  for (let s = 0; s <= F.len + 0.01; s += Math.max(0.5, F.len / Math.ceil(F.len / 2))) hi = Math.max(hi, groundHeight(...onWall(F, s, 0.5)));
  return hi;
}

// A piece of plaster wall from s0 to s1 along F, from y0 to y1, `out` m before it; `windows`: its bays' windows
// (u metres from `mid`, `half` the wall's half length), or closed
function plaster(B, F, s0, s1, y0, y1, { windows = false, mid = (s0 + s1) / 2, half = (s1 - s0) / 2, out = 0, bucket = 'plaster' } = {}) {
  if (s1 - s0 < 0.02 || y1 - y0 < 0.02) return;
  const P = (s, y) => { const [x, z] = onWall(F, s, out); return [x, y, z]; };
  const v = (y) => vOf(y) - (windows ? 0 : CLOSED);
  B.quad(bucket, P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[s0 - mid, v(y0)], [s1 - mid, v(y0)], [s1 - mid, v(y1)], [s0 - mid, v(y1)]], { half: windows ? half : 0 });
}

// A volume: its walls from the base up to its roof (a closed plinth up to the first floor whose windows clear the
// ground, the floors' windows up to its line, the parapet), the cornice at its line, the coping, the roof
function buildPart(B, p) {
  const ring = outwardRing(p.ring), base = SCHATZALP.base;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    if (p.front && onFront(a, b)) continue; // (the long front: buildFront)
    const hi = groundAlong(F) + 0.1;
    let from = SCHATZALP.foot;
    while (from + (from === SCHATZALP.foot ? ARCH.lo : WIN.lo) < hi) from += STOREY;
    const windows = F.len >= 2.4 && from < p.line;
    plaster(B, F, 0, F.len, base, windows ? from : p.line);
    if (windows) plaster(B, F, 0, F.len, from, p.line, { windows: true });
    plaster(B, F, 0, F.len, p.line, p.top);
    if (F.len >= 1) {
      B.box('trim', F, -0.05, F.len + 0.05, 0, 0.22, p.line, p.line + 0.2, C.cornice);
      B.box('trim', F, -0.05, F.len + 0.05, -0.2, 0.08, p.top - 0.08, p.top + 0.06, C.coping, { top: 'roof' });
    }
  }
  flatRoof(B, ring, p.top);
}

// The long front towards the valley: the end pavilions flush with their windows on every floor; between them the
// ground floor's arches on the front's line, the four upper floors set back behind the lying halls (slabs, posts,
// railings), the parapet over them (higher on the middle part, with the name); the cornice along it all
function buildFront(B) {
  const Fr = SCHATZALP.front, F = frontFrame(), L = F.len, mid = L / 2, half = L / 2;
  const [g0, g1] = galleryStretch(), { from: c0, to: c1, top: cTop } = Fr.centre, D = Fr.galleries.depth;
  const line = SCHATZALP.line, foot = SCHATZALP.foot, first = FLOORS[0];
  const cuts = [...new Set([0, g0, c0, c1, g1, L])].sort((x, y) => x - y);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const s0 = cuts[i], s1 = cuts[i + 1], top = s0 >= c0 - 0.01 && s1 <= c1 + 0.01 ? cTop : Fr.top;
    const hall = s0 >= g0 - 0.01 && s1 <= g1 + 0.01;
    plaster(B, F, s0, s1, SCHATZALP.base, foot);
    plaster(B, F, s0, s1, foot, hall ? first : line, { windows: true, mid, half });
    if (hall) plaster(B, F, s0, s1, first, line, { windows: true, mid, half, out: -D, bucket: 'loggia' });
    plaster(B, F, s0, s1, line, top);
    B.box('trim', F, s0, s1, -0.2, 0.08, top - 0.08, top + 0.06, C.coping, { top: 'roof' });
  }
  // the cornice under the parapet and a band over the ground floor
  B.box('trim', F, -0.05, L + 0.05, 0, 0.3, line - 0.05, line + 0.18, C.cornice);
  for (const [s0, s1] of [[-0.05, g0], [g1, L + 0.05]]) B.box('trim', F, s0, s1, 0, 0.12, first - 0.2, first, C.cornice);
  // the halls' ends (the pavilions' sides) and their ceiling under the parapet
  const P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  const end = (s, o0, o1) => B.quad('plaster', P(s, o0, first), P(s, o1, first), P(s, o1, line), P(s, o0, line),
    [[0, vOf(first) - CLOSED], [1, vOf(first) - CLOSED], [1, vOf(line) - CLOSED], [0, vOf(line) - CLOSED]]);
  end(g0, 0, -D); end(g1, -D, 0);
  B.quad('trim', P(g0, -D, line), P(g1, -D, line), P(g1, 0, line), P(g0, 0, line), undefined, { colour: C.white });
  // the slabs (the first floor's over the ground floor's ceiling), the posts at the bays' edges, the railings
  const R = Fr.galleries.rail, edges = [];
  for (let s = g0; s <= g1 + 0.01; s += BAY) edges.push(s);
  FLOORS.forEach((y, k) => {
    const next = k + 1 < FLOORS.length ? FLOORS[k + 1] - 0.22 : line;
    B.box('trim', F, g0, g1, -D, 0.14, y - 0.22, y, C.slab);
    for (const s of edges) B.box('trim', F, s - 0.09, s + 0.09, -0.2, -0.02, y, next, C.white);
    B.box('trim', F, g0, g1, -0.16, -0.04, y + R - 0.06, y + R + 0.03, C.white);
    for (let j = 0; j + 1 < edges.length; j++) {
      const s0 = edges[j] + 0.09, s1 = edges[j + 1] - 0.09;
      B.quad('rail', P(s0, -0.1, y), P(s1, -0.1, y), P(s1, -0.1, y + R - 0.06), P(s0, -0.1, y + R - 0.06), [[0, 0], [s1 - s0, 0], [s1 - s0, 1], [0, 1]]);
    }
  });
  // the name on the middle part's parapet
  const N = SCHATZALP.name, nm = (c0 + c1) / 2;
  B.decal(F, nm - N.w / 2, nm + N.w / 2, 0.04, N.y0, N.y1, 'name');
  // the flags on poles on the roof behind the front
  const Fl = SCHATZALP.flags, roof = Fr.top;
  for (const s of Fl.at) {
    const y1 = roof + Fl.pole;
    B.box('trim', F, s - 0.05, s + 0.05, -Fl.back - 0.05, -Fl.back + 0.05, roof - 0.1, y1, C.pole);
    const [px, pz] = onWall(F, s + 0.06, -Fl.back);
    const front = { a: [px, pz], u: F.u, n: F.n }, back = { a: [px + F.u[0] * Fl.side, pz + F.u[1] * Fl.side], u: [-F.u[0], -F.u[1]], n: [-F.n[0], -F.n[1]] };
    B.decal(front, 0, Fl.side, 0.01, y1 - Fl.side - 0.1, y1 - 0.1, 'flag', { fly: 1 });
    B.decal(back, 0, Fl.side, 0.01, y1 - Fl.side - 0.1, y1 - 0.1, 'flag', { fly: -1 });
  }
}

// The porches at the ends of the middle part: white, one floor high, an arched door in front over steps, a
// balustrade round the roof (the first floor's hall walks out onto it)
function buildPorches(B) {
  const F = frontFrame(), first = FLOORS[0], foot = SCHATZALP.foot;
  for (const p of SCHATZALP.porches) {
    const [s0, s1] = porchStretch(p), o = p.out, m = (s0 + s1) / 2;
    B.box('trim', F, s0, s1, 0, o, SCHATZALP.base, first, C.white);
    B.box('trim', F, s0 - 0.12, s1 + 0.12, -0.05, o + 0.12, first - 0.3, first, C.cornice);
    // the balustrade: a low wall on the three free sides
    B.box('trim', F, s0 - 0.05, s1 + 0.05, o - 0.15, o + 0.05, first, first + 0.95, C.white);
    for (const s of [s0 - 0.05, s1 - 0.15]) B.box('trim', F, s, s + 0.2, 0, o, first, first + 0.95, C.white);
    // the door, the steps before it
    const PF = { a: onWall(F, 0, o), u: F.u, n: F.n };
    B.decal(PF, m - 1.15, m + 1.15, 0.02, foot, foot + 3.0, 'door');
    const g = groundHeight(...onWall(F, m, o + 0.8)), n = Math.max(1, Math.ceil((foot - g) / 0.18));
    // (n steps of up to 18 cm, the lowest the farthest out)
    for (let k = 0; k < n; k++) B.box('trim', F, m - 1.7, m + 1.7, o, o + 0.32 * (n - k), g - 0.6, g + (k + 1) * (foot - g) / n, C.step);
  }
}

/**
 * Builds the Berghotel Schatzalp into `scene`. Returns { group, colliders } (none of its own: the walls stand on the
 * outlines it registers, the porches' with them).
 */
export function buildSchatzalp(scene) {
  const root = new THREE.Group();
  root.name = 'Berghotel Schatzalp';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: ['plaster', 'loggia'], name: 'Schatzalp' }), M = materials();
  for (const p of SCHATZALP.parts) buildPart(B, p);
  buildFront(B);
  buildPorches(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('schatzalp', { group: root, colliders: [] });
}
