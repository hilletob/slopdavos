import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, fract, floor, hash, mix, smoothstep, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, litWindow, nightGlow, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import { BUENDA, atFront, fenceRuns, frontFrame, groundOutlines, onWall, roofY, stuebliRing, topAt, wallFrame, wallPart, wallTops } from './buenda-data.js';

export { BUENDA };

// The Hotel Bünda in Davos Dorf rebuilt by hand (js/buenda-data.js), standing in for its two swissBUILDINGS3D volumes,
// which the streamed tiles drew as white blocks with the town houses' windows: the surveyed walls in white plaster under
// the surveyed roofs (one broad, shallow gable across the house, its ridge running north–south, the low annex's roof on
// the north-east), dark grey with a dark timber soffit and fascia, five chimneys. A window in every bay of every floor
// that fits under the roof, white-framed between dark brown shutters (drawn by the wall's material from its uv: metres
// along the wall, metres up the floors' grid), lit here and there at night; on the south gable the dark timber panel up
// its middle with its own balcony, the long balcony along the first floor with its geraniums, the name painted beside
// the panel, the arched door; the east wing's upper floor and the gables' lofts in dark boards. Before the south front
// the paved terrace with its striped awnings, parasols and board fence, and in the corner before the east wing the
// glazed Bündastübli under its little gable with its red sign. Six meshes: the plaster, the timber, the roofs, the
// glass, the trim (one vertex-coloured mesh) and the lettering (one canvas atlas).

excludeBuildings(BUENDA.exclude);
// (the player's walls on the surveyed outline and the Stübli, not on OSM's outline, which stood up to 1.1 m off them:
// js/landmarks.js)
SURVEYED_FOOTPRINTS.set(BUENDA.osm, groundOutlines());
// (the restaurant's generic sign: the house carries its name itself)
SHOP_EXCLUSIONS.add(BUENDA.shop);

const STOREY = BUENDA.storey, BAY = BUENDA.bay, WIN = BUENDA.win, FLOOR = BUENDA.floor;
// v of a wall: metres up the floors' grid (a floor's foot at every multiple of STOREY, the ground floor's at 40 of
// them); closed walls carry v − CLOSED
const UP = 40 * STOREY;
const CLOSED = 300 * STOREY;
const vOf = (y, open) => y - FLOOR + UP - (open ? 0 : CLOSED);
// a window with its shutters: the half width the bay needs
const WIN_OUT = WIN.half + 0.04 + WIN.shutter;

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const PLASTER = [0.6, 0.595, 0.57], TIMBER = [0.1, 0.055, 0.03], SHUTTER = [0.13, 0.066, 0.032], FRAME = [0.56, 0.56, 0.54];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.1, 0.1, 0.105], 0.85);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a lit band per floor at night, js/landmark-buildings.js SIMPLE_SKINS)
    M.plaster = SIMPLE_SKINS.windowed([0.55, 0.55, 0.525], STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.9, 0.35, { bay: BAY, half: WIN.half });
    M.timber = SIMPLE_SKINS.windowed(TIMBER, STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.85, 0.35, { bay: BAY, half: WIN.half });
    M.glass = SIMPLE_SKINS.glow([0.06, 0.075, 0.08], 0.15, 0.5, [1.0, 0.8, 0.55], 0.25);
    return M;
  }
  const U = uv().x, V = uv().y;
  const near = fade(140, 420), fine = fade(8, 28);
  const glow = nightGlow();
  // A window in the bay: its white frame, a post and a rail in it, the panes; the panes lit here and there at night
  const windowOf = (g, seed) => {
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu: g.bu, fv: g.fv, open: g.open, half: WIN.half, lo: WIN.lo, hi: WIN.hi, sill: { half: WIN.half + 0.08, lo: WIN.lo - 0.08, hi: WIN.lo } });
    const win = sunk.win;
    const bars = smoothstep(0.035, 0.02, abs(sunk.u)).max(smoothstep(0.035, 0.02, abs(sunk.v.sub(WIN.hi - 0.45))));
    const pane = sunk.rect(WIN.half - 0.08, WIN.lo + 0.08, WIN.hi - 0.08).mul(float(1).sub(bars.mul(near))).mul(g.open);
    const glassC = mix(vec3(0.02, 0.026, 0.03), vec3(0.08, 0.09, 0.1), worldNoise(0.07));
    // (a hotel: rooms lit here and there in the evening, fewer towards midnight)
    const lit = litWindow(g.bay, g.storey.add(g.half.mul(3.3)), seed, { share: 0.3, late: 0.08, tone: twoTones([1.0, 0.74, 0.46], [1.0, 0.86, 0.68], 0.7) });
    return { sunk, win, pane, glassC, lit };
  };
  // White plaster: a window per bay and floor between its dark brown shutters (their boards fading out with distance),
  // a light sill under it
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const g = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, up: UP, winHalf: WIN_OUT });
    const { sunk, win, pane, glassC, lit } = windowOf(g, 23);
    const shutter = smoothstep(0.012, -0.012, abs(abs(g.bu).sub(WIN.half + 0.04 + WIN.shutter / 2)).sub(WIN.shutter / 2))
      .mul(smoothstep(WIN.lo - 0.02, WIN.lo, g.fv)).mul(smoothstep(WIN.hi + 0.02, WIN.hi, g.fv)).mul(g.open);
    const slats = smoothstep(0.36, 0.5, abs(fract(g.fv.div(0.07)).sub(0.5))).mul(fine).mul(0.35);
    const sill = sunk.flat(g.rect(WIN.half + 0.08, WIN.lo - 0.08, WIN.lo).mul(g.open).mul(near));
    const wall = mix(vec3(...PLASTER).mul(0.93), vec3(...PLASTER).mul(1.04), worldNoise(0.3));
    let c = mix(wall, vec3(0.5, 0.49, 0.47), sill);
    c = mix(c, vec3(...SHUTTER).mul(float(1).sub(slats)), shutter);
    c = mix(c, vec3(...FRAME), win);
    c = mix(c, glassC, pane);
    sunk.finish(m, c, vec3(0.5, 0.49, 0.47));
    m.roughnessNode = mix(mix(float(0.92), float(0.7), shutter), float(0.12), pane);
    m.metalnessNode = pane.mul(0.5);
    m.emissiveNode = lit.mul(pane).mul(glow.mul(1.1));
    sunk.mirror(m, pane, g.bay);
    M.plaster = m;
  }
  // Dark timber: vertical boards of a shade each (their joints fading out with distance), a window per bay and floor in
  // a white frame
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
    const g = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, up: UP, winHalf: WIN.half });
    const { sunk, win, pane, glassC, lit } = windowOf(g, 29);
    const board = floor(U.div(0.16));
    const joint = smoothstep(0.42, 0.5, abs(fract(U.div(0.16)).sub(0.5))).mul(fine).mul(0.45);
    const wood = mix(vec3(...TIMBER).mul(0.85), vec3(...TIMBER).mul(1.2), hash(board.mul(17.3).add(floor(V.div(3.1)).mul(5.1)))).mul(float(1).sub(joint));
    let c = mix(wood, vec3(...FRAME), win);
    c = mix(c, glassC, pane);
    sunk.finish(m, c);
    m.roughnessNode = mix(float(0.85), float(0.12), pane);
    m.metalnessNode = pane.mul(0.5);
    m.emissiveNode = lit.mul(pane).mul(glow.mul(1.1));
    sunk.mirror(m, pane, g.bay);
    M.timber = m;
  }
  // The Stübli's glazing: small panes in dark brown bars, a warm glow behind at night (shut: faint)
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.12, metalness: 0.6 });
    const mu = abs(fract(U.div(0.62)).sub(0.5)), mv = abs(fract(V.div(0.7)).sub(0.5));
    const bar = smoothstep(0.43, 0.46, mu).max(smoothstep(0.43, 0.46, mv)).mul(near.mul(0.8).add(0.2));
    m.colorNode = mix(mix(vec3(0.03, 0.04, 0.045), vec3(0.09, 0.1, 0.1), worldNoise(0.2)), vec3(...SHUTTER), bar);
    m.roughnessNode = mix(float(0.12), float(0.8), bar);
    m.metalnessNode = mix(float(0.6), float(0), bar);
    m.emissiveNode = vec3(1.0, 0.78, 0.5).mul(float(1).sub(bar)).mul(glow.mul(0.18));
    M.glass = m;
  }
  return M;
}

// --- The lettering: one canvas atlas ----------------------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 256];
export const ATLAS = {
  name: [0, 0, 1024, 140],
  stuebli: [0, 144, 640, 96]
};

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // The name painted on the plaster in dark brown
  cell('name', (w, h) => {
    g.fillStyle = '#3a2416';
    g.font = 'bold 104px Georgia, "Times New Roman", serif';
    g.fillText('Hotel Bünda', w / 2, h / 2 + 6, w - 40);
  });
  // The Stübli's sign: a red board, its name in cream, a thin cream line round it
  cell('stuebli', (w, h) => {
    g.fillStyle = '#9e1b1b'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#efe2c0'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#f4e8c8';
    g.font = 'italic bold 60px Georgia, "Times New Roman", serif';
    g.fillText('Bündastübli', w / 2, h / 2 + 3, w - 50);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  timber: TIMBER, dark: [0.07, 0.04, 0.022], soffit: [0.09, 0.05, 0.028], fascia: [0.08, 0.045, 0.025], plinth: [0.3, 0.29, 0.27],
  plaster: PLASTER, cap: [0.12, 0.12, 0.125], stone: [0.42, 0.39, 0.34], door: [0.16, 0.085, 0.04], paving: [0.33, 0.31, 0.28],
  kerb: [0.27, 0.26, 0.24], leaves: [0.07, 0.17, 0.04], red: [0.5, 0.03, 0.035], pink: [0.55, 0.1, 0.16],
  cream: [0.64, 0.58, 0.38], yellow: [0.62, 0.46, 0.12], canvas: [0.66, 0.65, 0.6], pole: [0.5, 0.5, 0.48]
};

/** Which bucket a wall's floor band is (k: 0 the ground floor) and whether it carries windows */
function bandStyle(i, k) {
  if (k < 0) return { bucket: 'plaster', windows: false };
  if (i === 0) return { bucket: 'plaster', windows: k <= 1 }; // the south gable: the panel over the first floor is trim
  if (i === 2) return { bucket: k >= 2 ? 'timber' : 'plaster', windows: true }; // the east wing's gable end in boards
  return { bucket: k >= 3 ? 'timber' : 'plaster', windows: true }; // the lofts in the gables
}

/** The longest stretch [from, to] of a wall where top(s) ≥ y (sampled every 5 cm), or null */
function stretchOver(tops, len, y) {
  let best = null, start = null;
  const n = Math.max(1, Math.ceil(len / 0.05));
  for (let i = 0; i <= n + 1; i++) {
    const s = Math.min(len, (i * len) / n), ok = i <= n && topAt(tops, s) >= y;
    if (ok && start === null) start = s;
    if ((!ok || i > n) && start !== null) {
      const end = Math.min(len, ((i - 1) * len) / n);
      if (!best || end - start > best[1] - best[0]) best = [start, end];
      start = null;
      if (i > n) break;
    }
  }
  return best;
}

/**
 * A wall a → b from the base up to its roof, in floor bands: each band's windows laid out from the middle of the
 * stretch where they fit under the roof (a gable's upper floors in its middle), the rest closed
 */
function buildWall(B, i, a, b) {
  const F = wallFrame(a, b);
  if (F.len < 0.05) return;
  const tops = wallTops(F, wallPart(a, b));
  const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  const maxTop = Math.max(...tops.map((t) => t.y));
  const bands = [{ k: -1, lo: BUENDA.base, hi: FLOOR }];
  for (let k = 0; FLOOR + k * STOREY < maxTop; k++) bands.push({ k, lo: FLOOR + k * STOREY, hi: FLOOR + (k + 1) * STOREY });
  for (const { k, lo, hi } of bands) {
    const st = bandStyle(i, k);
    const need = st.bucket === 'plaster' ? WIN_OUT : WIN.half;
    let I = st.windows ? stretchOver(tops, F.len, lo + WIN.hi + 0.3) : null;
    if (I && I[1] - I[0] < 2 * (need + 0.4) + 0.01) I = null;
    // the breaks: the roof's kinks, where the top crosses the band's edges, the windowed stretch's ends
    const S = new Set(tops.map((t) => t.s));
    if (I) { S.add(I[0]); S.add(I[1]); }
    for (let j = 1; j < tops.length; j++) {
      const p = tops[j - 1], q = tops[j];
      for (const y of [lo, hi]) if ((p.y - y) * (q.y - y) < 0) S.add(p.s + ((y - p.y) * (q.s - p.s)) / (q.y - p.y));
    }
    const ss = [...S].filter((s) => s >= 0 && s <= F.len).sort((x, y) => x - y);
    for (let j = 1; j < ss.length; j++) {
      const s0 = ss[j - 1], s1 = ss[j];
      if (s1 - s0 < 0.005) continue;
      const t0 = Math.min(hi, topAt(tops, s0)), t1 = Math.min(hi, topAt(tops, s1));
      if (t0 <= lo + 1e-3 && t1 <= lo + 1e-3) continue;
      const open = I && (s0 + s1) / 2 > I[0] && (s0 + s1) / 2 < I[1];
      const mid = open ? (I[0] + I[1]) / 2 : F.len / 2, half = open ? (I[1] - I[0]) / 2 : 0;
      const UV = (s, y) => [s - mid, vOf(y, open)];
      if (t0 <= lo + 1e-3) B.tri(st.bucket, P(s0, lo), P(s1, lo), P(s1, t1), [UV(s0, lo), UV(s1, lo), UV(s1, t1)]);
      else if (t1 <= lo + 1e-3) B.tri(st.bucket, P(s0, lo), P(s1, lo), P(s0, t0), [UV(s0, lo), UV(s1, lo), UV(s0, t0)]);
      else B.quad(st.bucket, P(s0, lo), P(s1, lo), P(s1, t1), P(s0, t0), [UV(s0, lo), UV(s1, lo), UV(s1, t1), UV(s0, t0)], { half });
    }
  }
  // (a triangle where the roof comes down into the band carries no windows: Builder.tri gives it aHalf 0)
  // the plinth: grey from under the ground to the ground floor's floor
  B.box('trim', F, 0, F.len, 0, 0.03, BUENDA.base + 2, FLOOR + 0.05, C.plinth);
  return { F, tops };
}

// The main block's north wall over the annex's roof: closed timber from the annex's roof up under the main roof
function buildOverAnnex(B) {
  const { a, b } = BUENDA.overAnnex, F = wallFrame(b, a); // (facing north: b on the left seen from the annex's roof)
  const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  const lowB = roofY(...onWall(F, 0.05, 0.1), 'annex') ?? 6.43, lowA = roofY(...onWall(F, F.len - 0.05, 0.1), 'annex') ?? 4.3;
  const hiA = (roofY(...onWall(F, F.len, -0.05), 'main') ?? lowA) - BUENDA.roofT;
  const UV = (s, y) => [s, vOf(y, false)];
  B.tri('timber', P(0, lowB - 0.3), P(F.len, lowA - 0.3), P(F.len, hiA), [UV(0, lowB), UV(F.len, lowA), UV(F.len, hiA)]);
}

// The roofs: the surveyed triangles facing up, the soffit under them, a dark fascia round their edges
function buildRoofs(B) {
  const T = BUENDA.roofT;
  const all = [...BUENDA.roofs.main, ...BUENDA.roofs.annex];
  const edges = new Map();
  const key = (x, z) => `${x.toFixed(1)},${z.toFixed(1)}`;
  for (const t of all) {
    let p = [[t[0], t[1], t[2]], [t[3], t[4], t[5]], [t[6], t[7], t[8]]];
    const up = (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]) > 0;
    if (!up) p = [p[0], p[2], p[1]];
    B.tri('roof', p[0], p[1], p[2], p.map((q) => [q[0], q[2]]));
    const d = p.map((q) => [q[0], q[1] - T, q[2]]);
    B.tri('trim', d[0], d[2], d[1], undefined, { colour: C.soffit });
    for (let i = 0; i < 3; i++) {
      const a = p[i], b = p[(i + 1) % 3], c = p[(i + 2) % 3];
      const k = [key(a[0], a[2]), key(b[0], b[2])].sort().join('|');
      const e = edges.get(k);
      if (e) e.n++; else edges.set(k, { a, b, c, n: 1 });
    }
  }
  for (const { a, b, c, n } of edges.values()) {
    if (n > 1) continue;
    // (outwards: away from the triangle's third corner)
    const nx = -(b[2] - a[2]), nz = b[0] - a[0];
    const [p, q] = nx * (a[0] - c[0]) + nz * (a[2] - c[2]) >= 0 ? [a, b] : [b, a];
    B.quad('trim', [p[0], p[1] - T - 0.06, p[2]], [q[0], q[1] - T - 0.06, q[2]], [q[0], q[1] + 0.03, q[2]], [p[0], p[1] + 0.03, p[2]], undefined, { colour: C.fascia });
  }
}

// The chimneys: white with a dark cap, from under the roof to a metre over it
function buildChimneys(B) {
  const F = frontFrame();
  for (const [s, o] of BUENDA.chimneys) {
    const ys = [[-0.35, -0.35], [0.35, -0.35], [0.35, 0.35], [-0.35, 0.35]].map(([ds, dO]) => roofY(...onWall(F, s + ds, o + dO)) ?? 8);
    const lo = Math.min(...ys) - 0.4, hi = Math.max(...ys) + 1.0;
    B.box('trim', F, s - 0.35, s + 0.35, o - 0.35, o + 0.35, lo, hi, C.plaster);
    B.box('trim', F, s - 0.45, s + 0.45, o - 0.45, o + 0.45, hi, hi + 0.12, C.cap);
  }
}

// A balcony on the south front: its slab on brackets, the boarded rail with its handrail, the geraniums over it
function buildBalcony(B, F, { s0, s1, floor: k, out }) {
  const y = FLOOR + k * STOREY;
  B.box('trim', F, s0, s1, 0, out, y - 0.2, y, C.timber);
  for (let s = s0 + 0.4; s < s1; s += 2.2) B.box('trim', F, s - 0.07, s + 0.07, 0, out - 0.15, y - 0.55, y - 0.2, C.dark);
  // the rail: boards on the front and the ends, a handrail on them
  B.box('trim', F, s0, s1, out - 0.06, out, y, y + 0.95, C.timber);
  for (const s of [s0, s1 - 0.06]) B.box('trim', F, s, s + 0.06, 0, out, y, y + 0.95, C.timber);
  B.box('trim', F, s0 - 0.04, s1 + 0.04, out - 0.1, out + 0.04, y + 0.95, y + 1.02, C.dark);
  // the flower boxes hung out on the rail, red geraniums in clumps
  for (let s = s0 + 0.15; s < s1 - 0.6; s += 1.05) {
    const e = Math.min(s1 - 0.15, s + 0.9);
    B.box('trim', F, s, e, out + 0.02, out + 0.24, y + 0.72, y + 0.94, C.timber);
    B.box('trim', F, s + 0.03, e - 0.03, out + 0.02, out + 0.3, y + 0.94, y + 1.06, C.leaves);
    const n = Math.max(2, Math.round((e - s) / 0.3));
    for (let j = 0; j < n; j++) {
      const c = s + ((j + 0.5) * (e - s)) / n, h = 0.1 + ((j * 7 + Math.round(s * 3)) % 3) * 0.04;
      B.box('trim', F, c - 0.12, c + 0.12, out + 0.03, out + 0.3, y + 1.0, y + 1.06 + h, (j + Math.round(s)) % 4 ? C.red : C.pink);
    }
  }
}

// The south gable: the dark timber panel up its middle from the second floor (its windows: three on the second floor,
// one in the loft), its balcony, the long balcony, the name, the door, the awnings
function buildFront(B, front) {
  const { F, tops } = front;
  const p = BUENDA.panel, y2 = FLOOR + 2 * STOREY, y3 = FLOOR + 3 * STOREY, O = 0.05;
  const P = (s, y) => { const [x, z] = onWall(F, s, O); return [x, y, z]; };
  const mid = (p.s0 + p.s1) / 2, half = (p.s1 - p.s0) / 2;
  // the second floor: a rectangle (the rake lies over it), its windows laid out from the panel's middle
  const UV = (s, y, open = true) => [s - mid, vOf(y, open)];
  B.quad('timber', P(p.s0, y2), P(p.s1, y2), P(p.s1, y3), P(p.s0, y3), [UV(p.s0, y2), UV(p.s1, y2), UV(p.s1, y3), UV(p.s0, y3)], { half });
  // the loft: up to the rake either side of the ridge, a single window in its middle
  const ridge = BUENDA.ridgeS, tR = topAt(tops, ridge) - 0.02;
  for (const [s0, s1] of [[p.s0, ridge], [ridge, p.s1]]) {
    const t0 = topAt(tops, s0) - 0.02, t1 = topAt(tops, s1) - 0.02;
    B.quad('timber', P(s0, y3), P(s1, y3), P(s1, s1 === ridge ? tR : t1), P(s0, s0 === ridge ? tR : t0),
      [UV(s0, y3), UV(s1, y3), UV(s1, s1 === ridge ? tR : t1), UV(s0, s0 === ridge ? tR : t0)], { half: WIN.half + 0.45 });
  }
  // the panel's edge boards
  for (const s of [p.s0, p.s1]) B.box('trim', F, s - 0.08, s + 0.08, 0, O + 0.04, y2, topAt(tops, s) - 0.02, C.dark);
  for (const b of BUENDA.balconies) buildBalcony(B, F, b);
  // the name beside the panel, on the plaster of the second floor
  const n = BUENDA.name;
  B.decal(F, n.s0, n.s1, 0.03, n.y0, n.y1, 'name');
  // the arched door's stone surround and its dark leaves, a step up from the terrace
  const d = BUENDA.door, top = FLOOR + 2.35;
  B.box('trim', F, d.s0 - 0.18, d.s1 + 0.18, 0, 0.05, FLOOR, top + 0.2, C.stone);
  B.box('trim', F, d.s0, d.s1, 0, 0.08, FLOOR, top, C.door);
  B.box('trim', F, (d.s0 + d.s1) / 2 - 0.02, (d.s0 + d.s1) / 2 + 0.02, 0.08, 0.1, FLOOR, top, C.dark);
  B.box('trim', F, d.s0 - 0.3, d.s1 + 0.3, 0, 0.7, BUENDA.deck.y - 0.1, FLOOR, C.stone);
  // the awnings: sloping out from under the long balcony, striped cream and yellow, a valance at the front (both faces)
  const A = BUENDA.awning;
  for (const [s0, s1] of BUENDA.awnings) {
    const n = Math.max(2, Math.round((s1 - s0) / A.stripe));
    for (let j = 0; j < n; j++) {
      const a = s0 + (j * (s1 - s0)) / n, b = s0 + ((j + 1) * (s1 - s0)) / n, c = j % 2 ? C.yellow : C.cream;
      const Q = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
      const w0 = Q(a, 0.05, A.y0), w1 = Q(b, 0.05, A.y0), f0 = Q(a, A.out, A.y1), f1 = Q(b, A.out, A.y1);
      B.quad('trim', f0, f1, w1, w0, undefined, { colour: c });
      B.quad('trim', w0, w1, f1, f0, undefined, { colour: c.map((v) => v * 0.75) });
      B.box('trim', F, a, b, A.out - 0.02, A.out, A.y1 - 0.24, A.y1, c);
    }
    B.box('trim', F, s0, s1, 0, 0.14, A.y0 - 0.02, A.y0 + 0.12, C.canvas); // (the box it rolls into)
  }
}

/** A thin oriented box collider in a wall's frame (s along it, o out of it), at world heights */
function collider(F, s0, s1, o0, o1, y0, y1) {
  const [cx, cz] = onWall(F, (s0 + s1) / 2, (o0 + o1) / 2), hx = (s1 - s0) / 2, hz = (o1 - o0) / 2;
  const cs = F.u[0], sn = -F.u[1]; // (the box's long axis in the world: (cs, −sn), js/buildings.js)
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}

/** The lowest ground along a stretch of a frame (s0–s1, o out of it) */
function lowAlong(F, s0, s1, o = 0) {
  let lo = Infinity;
  for (let s = s0; s <= s1 + 0.01; s += Math.max(0.5, (s1 - s0) / 12)) lo = Math.min(lo, groundHeight(...onWall(F, Math.min(s, s1), o)));
  return lo;
}

// The terrace: the paved deck down to the ground at its edges, the board fence with its posts round it, the step at the
// gap, the parasols. Returns its colliders: the fence's runs and the parasols' poles
function buildTerrace(B) {
  const F = frontFrame(), D = BUENDA.deck, y = D.y, colliders = [];
  const low = Math.min(lowAlong(F, D.s0, D.s1, D.o1), lowAlong(F, D.s0, D.s1, D.o0), groundHeight(...atFront(D.s0, 3)), groundHeight(...atFront(D.s1, 3)));
  B.box('trim', F, D.s0, D.s1, D.o0, D.o1, low - 0.4, y, C.paving);
  B.box('trim', F, D.s0 - 0.05, D.s1 + 0.05, D.o1 - 0.05, D.o1 + 0.12, low - 0.4, y + 0.06, C.kerb);
  for (const [a, b] of fenceRuns()) {
    const R = wallFrame(a, b), gl = lowAlong(R, 0, R.len);
    B.box('trim', R, 0, R.len, -0.06, 0.06, gl - 0.3, y + 0.22, C.kerb); // (the low base)
    B.box('trim', R, 0, R.len, -0.025, 0.025, y + 0.22, y + BUENDA.fenceHeight - 0.08, C.timber);
    B.box('trim', R, -0.04, R.len + 0.04, -0.06, 0.06, y + BUENDA.fenceHeight - 0.08, y + BUENDA.fenceHeight, C.dark);
    const n = Math.max(1, Math.round(R.len / 2));
    for (let j = 0; j <= n; j++) {
      const s = (j * R.len) / n;
      B.box('trim', R, s - 0.06, s + 0.06, -0.06, 0.06, y + 0.2, y + BUENDA.fenceHeight + 0.06, C.dark);
    }
    colliders.push(collider(R, 0, R.len, -0.1, 0.1, gl - 0.2, y + BUENDA.fenceHeight + 0.1));
  }
  // the step down to the path at the gap
  const [g0, g1] = BUENDA.steps;
  B.box('trim', F, g0, g1, D.o1, D.o1 + 0.45, groundHeight(...atFront((g0 + g1) / 2, D.o1 + 0.3)) - 0.3, y - 0.12, C.stone);
  // the parasols: a white pole, an eight-sided canopy
  for (const [s, o] of BUENDA.parasols) {
    const top = y + 2.45, r = 1.45, apex = top + 0.42;
    B.box('trim', F, s - 0.03, s + 0.03, o - 0.03, o + 0.03, y, apex, C.pole);
    B.box('trim', F, s - 0.25, s + 0.25, o - 0.25, o + 0.25, y, y + 0.08, C.pole);
    const [cx, cz] = onWall(F, s, o);
    for (let j = 0; j < 8; j++) {
      const a0 = (j / 8) * Math.PI * 2, a1 = ((j + 1) / 8) * Math.PI * 2;
      const e0 = [cx + Math.cos(a0) * r, top, cz + Math.sin(a0) * r], e1 = [cx + Math.cos(a1) * r, top, cz + Math.sin(a1) * r], c = [cx, apex, cz];
      B.tri('trim', e1, e0, c, undefined, { colour: C.canvas });
      B.tri('trim', e0, e1, [cx, apex - 0.06, cz], undefined, { colour: C.canvas.map((v) => v * 0.7) });
    }
    colliders.push(collider(F, s - 0.08, s + 0.08, o - 0.08, o + 0.08, y - 0.1, y + 2.2));
  }
  return colliders;
}

// The Bündastübli: a timber parapet, glazing in small panes, a band with the red sign, a little gable roof
function buildStuebli(B) {
  const S = BUENDA.stuebli, y = BUENDA.deck.y, eave = y + S.eave, ridge = y + S.ridge, F = frontFrame();
  const glass0 = y + 0.85, glass1 = y + 2.12;
  const walls = [
    [atFront(S.s0, 0), atFront(S.s0, S.o1)], // (the stub before the front's corner)
    [atFront(S.s0, S.o1), atFront(S.s1, S.o1)], // the front
    [atFront(S.s1, S.o1), atFront(S.s1, S.o0)] // the east side
  ];
  for (const [a, b] of walls) {
    const W = wallFrame(a, b);
    const P = (s, yy) => { const [x, z] = onWall(W, s); return [x, yy, z]; };
    const band = (y0, y1, bucket) => B.quad(bucket, P(0, y0), P(W.len, y0), P(W.len, y1), P(0, y1),
      [[0, vOf(y0, false)], [W.len, vOf(y0, false)], [W.len, vOf(y1, false)], [0, vOf(y1, false)]]);
    band(lowAlong(W, 0, W.len) - 0.3, glass0, 'timber');
    if (W.len > 1) {
      B.quad('glass', P(0, glass0), P(W.len, glass0), P(W.len, glass1), P(0, glass1), [[0, 0], [W.len, 0], [W.len, glass1 - glass0], [0, glass1 - glass0]]);
      const n = Math.max(1, Math.round(W.len / 1.25));
      for (let j = 0; j <= n; j++) { const s = (j * W.len) / n; B.box('trim', W, Math.max(0, s - 0.06), Math.min(W.len, s + 0.06), 0, 0.06, glass0, glass1, C.timber); }
      B.box('trim', W, 0, W.len, 0, 0.12, glass0 - 0.06, glass0, C.dark); // (the sill)
    } else band(glass0, glass1, 'timber');
    band(glass1, eave, 'timber');
  }
  // the front's gable and its sign
  const Fr = wallFrame(atFront(S.s0, S.o1), atFront(S.s1, S.o1)), L = Fr.len;
  const G = (s, yy) => { const [x, z] = onWall(Fr, s); return [x, yy, z]; };
  B.tri('timber', G(0, eave), G(L, eave), G(L / 2, ridge - 0.1), [[0, vOf(eave, false)], [L, vOf(eave, false)], [L / 2, vOf(ridge, false)]]);
  B.decal(Fr, (L - S.sign.w) / 2, (L + S.sign.w) / 2, 0.04, y + S.sign.y0, y + S.sign.y1, 'stuebli');
  // the roof: two planes from the ridge (along o) down to the eaves, over the front and the east side; its soffit and
  // the boards along its rakes
  const sm = (S.s0 + S.s1) / 2, slope = (ridge - eave) / (S.s1 - sm), ov = 0.35, o0 = S.o0, o1 = S.o1 + ov;
  const R = (s, o, yy) => { const [x, z] = onWall(F, s, o); return [x, yy, z]; };
  for (const sA of [S.s0, S.s1 + ov]) {
    const yA = (sA > sm ? eave - ov * slope : eave) + 0.12, yR = ridge + 0.12;
    const q = [R(sA, o1, yA), R(sm, o1, yR), R(sm, o0, yR), R(sA, o0, yA)];
    faced(B, 'roof', q, [0, 1, 0]);
    faced(B, 'trim', q.map((v) => [v[0], v[1] - 0.12, v[2]]), [0, -1, 0], C.soffit);
    faced(B, 'trim', [R(sA, o1, yA - 0.14), R(sm, o1, yR - 0.14), R(sm, o1, yR + 0.03), R(sA, o1, yA + 0.03)], [F.n[0], 0, F.n[1]], C.fascia);
  }
}

/** A quad into `bucket` turned to face `dir` (its corners round it either way), `colour` the trim's */
function faced(B, bucket, q, dir, colour = null) {
  const [a, b, , d] = q;
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const along = n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] >= 0;
  B.quad(bucket, ...(along ? q : [q[0], q[3], q[2], q[1]]), undefined, { colour });
}

/**
 * Builds the Hotel Bünda into `scene`. Returns { group, colliders }: the terrace's fence and the parasols' poles (the
 * walls are the surveyed outlines', js/buildings.js), at world heights.
 */
export function buildBuenda(scene) {
  const root = new THREE.Group();
  root.name = 'Hotel Bünda';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: ['plaster', 'timber'], name: 'Hotel Bünda' }), M = materials();
  // (the outline runs as wallFrame wants it, the south front first: tests/buenda.test.mjs)
  const ring = BUENDA.ring;
  let front = null;
  for (let i = 0; i < ring.length; i++) {
    const w = buildWall(B, i, ring[i], ring[(i + 1) % ring.length]);
    if (i === 0) front = w;
  }
  buildOverAnnex(B);
  buildRoofs(B);
  buildChimneys(B);
  if (front) buildFront(B, front);
  const colliders = buildTerrace(B);
  buildStuebli(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('buenda', { group: root, colliders });
}

export { stuebliRing };
