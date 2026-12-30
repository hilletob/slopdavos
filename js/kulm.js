import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, floor, fract, hash, length, max, mix, smoothstep, step, uv, vec2, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import { KULM, groundOutlines, kulmColliders, offsetRing, oldDecals, onWall, outwardRing, part, stretchesOf as stretches, terraceRails, wallFrame } from './kulm-data.js';

export { KULM };

// The Hotel Kulm on the Wolfgang pass rebuilt by hand (js/kulm-data.js), standing in for its swissBUILDINGS3D volumes,
// which the streamed tiles drew as white blocks with the town houses' windows. The old house in white plaster, its
// windows in dark brown frames with grey surrounds and little grey pediments, grey quoins at its corners, sgraffito
// animals, rosettes and a frieze on its road front, wooden balconies with red geraniums round its south-west corner,
// deep brown eaves and its top storey of dark boards with the glazed lookout; the low front on the road under its tin
// roof; the restaurant with its terrace, tin canopy and yellow awning; the wing towards the railway with its dining room
// behind a terrace on posts and a balcony of geraniums; the new wing in orange-brown slats with red panels and rosettes
// in some of its square windows, the "K" in its red disc and the name on its south-west face, its white top storey and
// the yellow-trussed glass bridge to the old house; the flag on the terrace. Seven meshes: the plaster, the timber, the
// glass, the roofs, the trim (one vertex-coloured mesh), the decals (one canvas atlas). The plough's road
// (js/missions-data-plough.js) stays clear of all of it.

excludeBuildings(KULM.exclude);
SHOP_EXCLUSIONS.add(KULM.osm); // (its own lettering: no generic hanging sign, js/shops.js)
// (the player's walls on the surveyed outlines, not on OSM's, js/landmarks.js)
for (const [id, rings] of Object.entries(groundOutlines())) SURVEYED_FOOTPRINTS.set(id, rings);

const BASE = KULM.base;
// The white walls' windows (js/kulm-data.js KULM.win): a storey of 3.1 m; v carries UP over the grid's line, closed
// walls v − CLOSED
const WIN = KULM.win, BAY = WIN.bay, STOREY = part('old').storey;
const UP = 40 * STOREY, CLOSED = 300 * STOREY;
// The new wing's square windows in its slats (KULM.winT), v from the slats' foot
const WIN_T = KULM.winT, BAY_T = WIN_T.bay, STOREY_T = WIN_T.storey;
const UP_T = 40 * STOREY_T, CLOSED_T = 300 * STOREY_T;
const TIMBER0 = part('wing').timber[0];

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const WHITE = [0.6, 0.6, 0.58], LARCH = [0.33, 0.14, 0.05];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.1, 0.075, 0.06], 0.85);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a lit band per floor at night, js/landmark-buildings.js SIMPLE_SKINS)
    M.plaster = SIMPLE_SKINS.windowed([0.52, 0.52, 0.5], STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.9, 0.4, { bay: BAY, half: WIN.half });
    M.timber = SIMPLE_SKINS.windowed([0.3, 0.13, 0.05], STOREY_T, WIN_T.lo / STOREY_T, WIN_T.hi / STOREY_T, 0.85, 0.35, { bay: BAY_T, half: WIN_T.half });
    M.glass = SIMPLE_SKINS.glow([0.08, 0.1, 0.11], 0.15, 0.6, [1.0, 0.8, 0.55], 0.45);
    return M;
  }
  const U = uv().x, V = uv().y;
  const near = fade(140, 420);
  const glow = nightGlow();
  const glassC = mix(vec3(0.02, 0.028, 0.034), vec3(0.075, 0.095, 0.11), worldNoise(0.07));
  // White plaster with a window per bay and floor: a dark brown frame, a post and a rail, a grey surround and a little
  // grey pediment over it, white curtains in some
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: WIN.half });
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: WIN.half, lo: WIN.lo, hi: WIN.hi });
    const win = sunk.win;
    const surround = rect(WIN.half + 0.11, WIN.lo - 0.12, WIN.hi + 0.09).mul(open).mul(near);
    const p0 = WIN.hi + 0.13, pH = 0.3;
    const ped = step(p0, fv).mul(step(fv, p0 + pH)).mul(step(abs(bu), float(WIN.half + 0.16).mul(float(1).sub(fv.sub(p0).div(pH))))).mul(open).mul(near);
    const bars = smoothstep(0.04, 0.025, abs(sunk.u)).max(smoothstep(0.035, 0.02, abs(sunk.v.sub(WIN.hi - 0.5))));
    const pane = sunk.rect(WIN.half - 0.07, WIN.lo + 0.07, WIN.hi - 0.07).mul(float(1).sub(bars.mul(near))).mul(open);
    const wall = mix(vec3(...WHITE).mul(0.93), vec3(...WHITE).mul(1.04), worldNoise(0.3));
    const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(half.mul(13.1)));
    const curtain = step(0.55, id).mul(smoothstep(WIN.half - 0.3, WIN.half - 0.28, abs(sunk.u))).mul(pane).mul(near);
    let c = mix(wall, vec3(0.34, 0.35, 0.35), surround.max(ped));
    c = mix(c, vec3(0.07, 0.04, 0.022), win);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.5, 0.48, 0.44), curtain);
    sunk.finish(m, c);
    const shiny = pane.mul(float(1).sub(curtain));
    m.roughnessNode = mix(float(0.92), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.5);
    // (a hotel: rooms lit here and there in the evening, fewer towards midnight)
    m.emissiveNode = litWindow(bay, storey.add(half.mul(3.3)), 23, { share: 0.4, late: 0.1, tone: twoTones([1.0, 0.74, 0.44], [0.95, 0.86, 0.72], 0.7) })
      .mul(pane).mul(mix(float(1), float(0.6), curtain)).mul(glow.mul(1.1));
    sunk.mirror(m, shiny, id);
    M.plaster = m;
  }
  // The new wing's slats: 11.5 cm each, dark gaps between them (fading out from 8 m, or they shimmer), each a shade of
  // its own; square windows in light frames, some of them red panels, some of those with a white rosette
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
    const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: BAY_T, storey: STOREY_T, closed: CLOSED_T, winHalf: WIN_T.half });
    const slat = fade(8, 28);
    const k = floor(V.div(0.115)), f = fract(V.div(0.115));
    const gap = smoothstep(0.7, 0.8, f).mul(slat);
    const sid = mix(float(0.5), hash(k.mul(17.3).add(floor(U.div(2.3)).mul(5.1))), slat);
    const wood = mix(vec3(LARCH[0] * 0.8, LARCH[1] * 0.78, LARCH[2] * 0.75), vec3(LARCH[0] * 1.22, LARCH[1] * 1.25, LARCH[2] * 1.3), sid.mul(0.6).add(worldNoise(0.4).mul(0.4)));
    let c = wood.mul(float(1).sub(gap.mul(0.75))).mul(mix(float(0.84), float(1), slat));
    const opening = rect(WIN_T.half, WIN_T.lo, WIN_T.hi).mul(open);
    const inner = rect(WIN_T.half - 0.08, WIN_T.lo + 0.08, WIN_T.hi - 0.08).mul(open);
    const kind = hash(bay.mul(31.7).add(storey.mul(57.3)).add(half.mul(7.1)));
    const red = step(0.5, kind), rosette = step(0.74, kind);
    const r = length(vec2(bu, fv.sub((WIN_T.lo + WIN_T.hi) / 2)));
    const ring = max(smoothstep(0.035, 0.018, abs(r.sub(0.4))), smoothstep(0.03, 0.014, abs(r.sub(0.24)))).max(smoothstep(0.085, 0.065, r));
    c = mix(c, vec3(0.42, 0.22, 0.1), opening);
    c = mix(c, vec3(0.5, 0.025, 0.03), inner.mul(red));
    c = mix(c, vec3(0.62, 0.6, 0.57), ring.mul(rosette).mul(inner).mul(near));
    const glass = inner.mul(float(1).sub(red));
    c = mix(c, glassC, glass);
    m.colorNode = c;
    m.roughnessNode = mix(float(0.85), float(0.12), glass);
    m.metalnessNode = glass.mul(0.5);
    m.emissiveNode = litWindow(bay, storey.add(half.mul(2.7)), 41, { share: 0.45, late: 0.12, tone: twoTones([1.0, 0.76, 0.48], [0.95, 0.88, 0.76], 0.7) }).mul(glass).mul(glow.mul(1.1));
    M.timber = m;
  }
  // The glazing (the restaurant, the bridge, the top storeys): dark frames every 1.3 m and a rail at 2.1 m, lit at night
  // (the dining rooms warm behind most panes)
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.8 });
    const mu = abs(fract(U.div(1.3)).sub(0.5)), mv = abs(fract(V.div(2.1)).sub(0.5));
    const frame = smoothstep(0.46, 0.475, mu).max(smoothstep(0.475, 0.488, mv)).mul(near.mul(0.85).add(0.15));
    const paneId = hash(floor(U.div(1.3)).mul(13.1).add(floor(V.div(2.1)).mul(7.3)));
    m.colorNode = mix(mix(vec3(0.05, 0.07, 0.08), vec3(0.12, 0.15, 0.16), paneId), vec3(0.06, 0.04, 0.025), frame);
    m.roughnessNode = mix(float(0.1), float(0.6), frame);
    m.metalnessNode = mix(float(0.8), float(0.2), frame);
    m.emissiveNode = vec3(1.0, 0.8, 0.55).mul(float(1).sub(frame)).mul(step(0.25, paneId).mul(paneId.mul(0.5).add(0.5))).mul(glow.mul(0.45));
    M.glass = m;
  }
  return M;
}

// --- The lettering, the emblems, the sgraffiti, the flag: one canvas atlas -------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  k: [0, 0, 256, 256],
  name: [256, 0, 768, 112],
  restaurant: [256, 116, 512, 64],
  frieze: [256, 184, 512, 40],
  rosette: [768, 116, 128, 128],
  flag: [896, 116, 128, 396],
  ibex: [0, 260, 200, 200],
  chamois: [200, 260, 200, 200],
  skier: [400, 260, 200, 200],
  quoins: [600, 248, 64, 264]
};
const GREY = '#8a8d8d', RED = '#c8102e';

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // The emblem: a white K (plain serif) in a red disc with a thin white ring
  cell('k', (w, h) => {
    g.fillStyle = RED; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 16, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffffff'; g.font = `bold ${Math.round(h * 0.62)}px Georgia, 'Times New Roman', serif`;
    g.fillText('K', w / 2, h / 2 + 8);
  });
  // The name in a plain serif, white
  cell('name', (w, h) => {
    g.fillStyle = '#f4f1ea'; g.font = `bold ${Math.round(h * 0.7)}px Georgia, 'Times New Roman', serif`;
    g.fillText('Kessler’s Kulm', w / 2, h / 2 + 4, w - 16);
  });
  // The restaurant's board on the canopy: dark letters on white
  cell('restaurant', (w, h) => {
    g.fillStyle = '#ece8df'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a2420'; g.font = `bold ${Math.round(h * 0.6)}px Georgia, 'Times New Roman', serif`;
    g.fillText('RESTAURANT KULM', w / 2, h / 2 + 2, w - 24);
  });
  // The grey frieze under the top floor: small triangles over a line of dots
  cell('frieze', (w, h) => {
    g.fillStyle = GREY;
    g.fillRect(0, h * 0.72, w, h * 0.12);
    for (let x = 6; x < w; x += 16) {
      g.beginPath(); g.moveTo(x, h * 0.62); g.lineTo(x + 6, h * 0.18); g.lineTo(x + 12, h * 0.62); g.closePath(); g.fill();
    }
  });
  // A rosette: a ring of petals round a disc
  cell('rosette', (w, h) => {
    const cx = w / 2, cy = h / 2, R = w / 2 - 6;
    g.strokeStyle = GREY; g.fillStyle = GREY; g.lineWidth = 6;
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.beginPath(); g.ellipse(cx + Math.cos(a) * R * 0.5, cy + Math.sin(a) * R * 0.5, R * 0.34, R * 0.13, a, 0, Math.PI * 2); g.fill();
    }
    g.beginPath(); g.arc(cx, cy, R * 0.16, 0, Math.PI * 2); g.fill();
  });
  // The flag on its pole: the Swiss cross on red over a red and a white half
  cell('flag', (w, h) => {
    g.fillStyle = RED; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.fillRect(w / 2, w * 1.05, w / 2, h - w * 1.05);
    g.fillRect(w * 0.4, w * 0.2, w * 0.2, w * 0.62); g.fillRect(w * 0.19, w * 0.41, w * 0.62, w * 0.2);
  });
  // The sgraffiti: an ibex, a chamois, a skier, in grey line drawn simply
  const animal = (w, h, horns) => {
    g.fillStyle = GREY; g.strokeStyle = GREY; g.lineCap = 'round';
    g.beginPath(); g.ellipse(w * 0.48, h * 0.52, w * 0.24, h * 0.1, -0.05, 0, Math.PI * 2); g.fill(); // the body
    g.lineWidth = 8;
    for (const [x0, x1] of [[0.3, 0.26], [0.36, 0.38], [0.6, 0.58], [0.66, 0.72]]) { g.beginPath(); g.moveTo(w * x0, h * 0.56); g.lineTo(w * x1, h * 0.82); g.stroke(); }
    g.beginPath(); g.moveTo(w * 0.68, h * 0.48); g.lineTo(w * 0.78, h * 0.34); g.stroke(); // the neck
    g.beginPath(); g.ellipse(w * 0.8, h * 0.32, w * 0.06, h * 0.035, 0.4, 0, Math.PI * 2); g.fill(); // the head
    g.lineWidth = 6; g.beginPath();
    if (horns === 'ibex') { g.moveTo(w * 0.78, h * 0.28); g.quadraticCurveTo(w * 0.7, h * 0.08, w * 0.56, h * 0.16); } else { g.moveTo(w * 0.79, h * 0.28); g.quadraticCurveTo(w * 0.8, h * 0.18, w * 0.75, h * 0.17); }
    g.stroke();
  };
  cell('ibex', (w, h) => animal(w, h, 'ibex'));
  cell('chamois', (w, h) => animal(w, h, 'chamois'));
  cell('skier', (w, h) => {
    g.strokeStyle = GREY; g.fillStyle = GREY; g.lineCap = 'round'; g.lineWidth = 9;
    g.beginPath(); g.arc(w * 0.55, h * 0.18, w * 0.06, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(w * 0.53, h * 0.26); g.lineTo(w * 0.45, h * 0.5); g.lineTo(w * 0.55, h * 0.64); g.lineTo(w * 0.48, h * 0.82); g.stroke();
    g.beginPath(); g.moveTo(w * 0.45, h * 0.5); g.lineTo(w * 0.36, h * 0.66); g.lineTo(w * 0.3, h * 0.8); g.stroke();
    g.beginPath(); g.moveTo(w * 0.5, h * 0.32); g.lineTo(w * 0.72, h * 0.42); g.moveTo(w * 0.5, h * 0.32); g.lineTo(w * 0.3, h * 0.38); g.stroke();
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(w * 0.72, h * 0.42); g.lineTo(w * 0.8, h * 0.86); g.moveTo(w * 0.3, h * 0.38); g.lineTo(w * 0.2, h * 0.8); g.stroke(); // the poles
    g.beginPath(); g.moveTo(w * 0.12, h * 0.86); g.lineTo(w * 0.72, h * 0.84); g.moveTo(w * 0.1, h * 0.8); g.lineTo(w * 0.62, h * 0.88); g.stroke(); // the skis
  });
  // The quoins: grey blocks, long and short in turn, down a corner
  cell('quoins', (w, h) => {
    g.fillStyle = GREY;
    const n = 20, bh = h / n;
    for (let i = 0; i < n; i++) g.fillRect(0, i * bh + 2, i % 2 ? w * 0.62 : w, bh - 4);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  eaves: [0.085, 0.05, 0.03], soffit: [0.16, 0.1, 0.06], board: [0.15, 0.072, 0.03], slab: [0.12, 0.07, 0.04], post: [0.11, 0.06, 0.03],
  green: [0.035, 0.11, 0.03], bloom: [0.62, 0.035, 0.035], bloom2: [0.7, 0.12, 0.1], tin: [0.11, 0.115, 0.12], awning: [0.6, 0.47, 0.12],
  plinth: [0.28, 0.27, 0.25], dark: [0.035, 0.035, 0.04], coping: [0.36, 0.36, 0.35], pent: [0.16, 0.085, 0.045], steel: [0.62, 0.48, 0.05],
  stone: [0.26, 0.25, 0.23], deck: [0.22, 0.15, 0.09], pole: [0.6, 0.6, 0.6], chimney: [0.45, 0.45, 0.44], white: WHITE
};
const P = (F, s, y, o = 0) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
const isWall = (F, w) => near(F.a, w.a) && near(onWall(F, F.len), w.b);

/** The highest ground along a stretch of a wall (0.5 m before it) */
function groundAlong(F, s0 = 0, s1 = F.len) {
  let hi = -Infinity;
  for (let s = s0; s <= s1 + 0.01; s += Math.max(0.4, (s1 - s0) / Math.ceil((s1 - s0) / 1.5))) hi = Math.max(hi, groundHeight(...onWall(F, Math.min(s, s1), 0.5)));
  return hi;
}
/** The lowest ground along a stretch of a wall (`o` before it) */
function groundLow(F, s0, s1, o = 0.5) {
  let lo = Infinity;
  for (let s = s0; s <= s1 + 0.01; s += Math.max(0.4, (s1 - s0) / 8)) lo = Math.min(lo, groundHeight(...onWall(F, Math.min(s, s1), o)));
  return lo;
}

/** A plaster quad on a wall: s0–s1 along it, from y0 up to y1a (at s0) and y1b (at s1); windows on a grid with its
 * floor's top at `line` (or closed) */
function plaster(B, F, s0, s1, y0, y1a, y1b, line, windows) {
  if (Math.max(y1a, y1b) - y0 < 0.02 || s1 - s0 < 0.02) return;
  const mid = (s0 + s1) / 2, v = (y) => y - line + UP - (windows ? 0 : CLOSED);
  B.quad('plaster', P(F, s0, y0), P(F, s1, y0), P(F, s1, y1b), P(F, s0, y1a),
    [[s0 - mid, v(y0)], [s1 - mid, v(y0)], [s1 - mid, v(y1b)], [s0 - mid, v(y1a)]], { half: windows ? (s1 - s0) / 2 : 0 });
}
/** A timber quad on a wall (`o` before it): windows on the slats' grid in its middle column, or closed */
function timber(B, F, s0, s1, y0, y1, windows, o = 0) {
  if (y1 - y0 < 0.02 || s1 - s0 < 0.02) return;
  const mid = (s0 + s1) / 2, v = (y) => y - TIMBER0 + UP_T - (windows ? 0 : CLOSED_T);
  B.quad('timber', P(F, s0, y0, o), P(F, s1, y0, o), P(F, s1, y1, o), P(F, s0, y1, o),
    [[s0 - mid, v(y0)], [s1 - mid, v(y0)], [s1 - mid, v(y1)], [s0 - mid, v(y1)]], { half: windows ? (s1 - s0) / 2 : 0 });
}
/** A pane of glass on a wall (`o` before it), uv in metres from its lower left corner */
function glass(B, F, s0, s1, y0, y1, o = 0.04) {
  if (y1 - y0 < 0.1 || s1 - s0 < 0.1) return;
  B.quad('glass', P(F, s0, y0, o), P(F, s1, y0, o), P(F, s1, y1, o), P(F, s0, y1, o), [[0, 0], [s1 - s0, 0], [s1 - s0, y1 - y0], [0, y1 - y0]]);
}

/**
 * A slab over an outline: its top at yAt([x, z]) into `bucket` (the roofs', or the trim's in `top` colour), its
 * underside and its edges `th` thick in the trim's `colour`
 */
function slab(B, ring, yAt, th, colour, { bucket = 'roof', top = null } = {}) {
  const r = outwardRing(ring);
  flatRoof(B, r, (q) => yAt(q), { bucket, colour: bucket === 'trim' ? top || colour : null });
  const contour = r.map(([x, z]) => new THREE.Vector2(x, z));
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const p = [r[i], r[j], r[k]].map((q) => [q[0], yAt(q) - th, q[1]]);
    const up = (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]) > 0;
    const t = up ? [p[0], p[2], p[1]] : p;
    B.tri('trim', t[0], t[1], t[2], undefined, { colour });
  }
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], ya = yAt(a), yb = yAt(b);
    B.quad('trim', [a[0], ya - th, a[1]], [b[0], yb - th, b[1]], [b[0], yb, b[1]], [a[0], ya, a[1]], undefined, { colour });
  }
}

/** A strip from (s0, y0) to (s1, y1) on a wall's plane `o` before it, `w` wide (a truss's diagonal) */
function strip(B, F, s0, y0, s1, y1, o, w, colour) {
  const ds = s1 - s0, dy = y1 - y0, l = Math.hypot(ds, dy), ns = (-dy / l) * w / 2, ny = (ds / l) * w / 2;
  B.quad('trim', P(F, s0 - ns, y0 - ny, o), P(F, s1 - ns, y1 - ny, o), P(F, s1 + ns, y1 + ny, o), P(F, s0 + ns, y0 + ny, o), undefined, { colour });
}

/** A rail of boards with a box of geraniums on it along a wall's frame (s0–s1, `o` out, from y up) */
function geraniumRail(B, F, s0, s1, o, y, h = 0.95) {
  B.box('trim', F, s0, s1, o - 0.07, o, y, y + h, C.board);
  B.box('trim', F, s0, s1, o - 0.05, o + 0.2, y + h - 0.05, y + h + 0.16, C.green);
  // the blooms in tufts, two reds
  for (let s = s0 + 0.05, i = 0; s < s1 - 0.1; s += 0.62, i++) {
    B.box('trim', F, s, Math.min(s1 - 0.05, s + 0.52), o - 0.02, o + 0.27, y + h + 0.1, y + h + 0.38 + (i % 3) * 0.05, i % 4 === 1 ? C.bloom2 : C.bloom);
  }
}

// The volumes: each wall cut where another part stands before it, from that part's roof (or the ground) up to its own
// top; the punched walls with their windows from the first floor whose sills clear the ground, a closed plinth under it
function topAt(p) {
  if (p.id !== 'low') return () => p.top;
  // the low front's tin roof: from its eaves on the road up to the old house (a plane rising with the distance from
  // its west wall)
  const W = wallFrame([1738.3, -4181.4], [1735.5, -4169.2]);
  const d = (q) => -((q[0] - W.a[0]) * W.n[0] + (q[1] - W.a[1]) * W.n[1]);
  const dMax = Math.max(...p.ring.map(d));
  return (q) => p.top + (p.roofTop - p.top) * (d(q) / dMax);
}

function buildPart(B, p) {
  const ring = outwardRing(p.ring), top = topAt(p), eaves = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    let external = false;
    if (F.len < 0.05) { eaves.push(0); continue; }
    for (const st of stretches(p, F)) {
      const ya = top(onWall(F, st.from)), yb = top(onWall(F, st.to));
      if (st.cover >= Math.min(ya, yb) - 0.05) continue;
      external = true;
      const y0 = Math.max(BASE, st.cover), len = st.to - st.from;
      if (p.kind === 'punched') {
        const hi = Math.max(groundAlong(F, st.from, st.to) + 0.25, st.cover + 0.3);
        const k = Math.floor((p.line - (hi - WIN.lo)) / p.storey + 1e-6);
        // (the first floor whose sills clear the ground and what stands before the wall)
        const fromY = p.line - k * p.storey;
        if (len < 1.8 || fromY >= Math.min(ya, yb) - WIN.lo - 0.5) { plaster(B, F, st.from, st.to, y0, ya, yb, p.line, false); continue; }
        plaster(B, F, st.from, st.to, y0, Math.max(y0, fromY), Math.max(y0, fromY), p.line, false);
        const wa = Math.min(ya, p.line), wb = Math.min(yb, p.line);
        plaster(B, F, st.from, st.to, Math.max(y0, fromY), wa, wb, p.line, true);
        if (Math.max(ya, yb) > p.line) plaster(B, F, st.from, st.to, p.line, Math.max(ya, p.line), Math.max(yb, p.line), p.line, false);
      } else plaster(B, F, st.from, st.to, y0, ya, yb, 85.1, false);
      if (p.kind === 'wing') wingWindows(B, p, F, st);
    }
    eaves.push(external && p.eaves ? p.eaves : 0);
  }
  if (p.eaves) {
    // the roof over its eaves: a slab out over the walls standing free, dark brown under it and at its edge
    const th = p.eaves >= 0.6 ? 0.35 : 0.2;
    const edge = offsetRing(ring, eaves);
    slab(B, edge, (q) => top(q) + th, th, p.eaves >= 0.6 ? C.eaves : C.coping);
  } else flatRoof(B, ring, p.top);
}

// The restaurant's and the wing's walls: their dining room's glazing over the ground, the windows of the floor of rooms
// over it, the lower floor's doors and windows towards the railway
function wingWindows(B, p, F, st) {
  const [lower, main, upper] = p.floors, len = st.to - st.from;
  if (len < 2.4) return;
  const hiG = groundAlong(F, st.from, st.to) + 0.25;
  if (st.cover < main) {
    const g0 = Math.max(main + 0.3, hiG), g1 = upper - 0.35;
    if (g1 - g0 >= 1.6) {
      glass(B, F, st.from + 0.3, st.to - 0.3, g0, g1);
      B.box('trim', F, st.from + 0.2, st.to - 0.2, 0, 0.08, g1, g1 + 0.12, C.eaves);
    }
    // (below it, where the ground falls away: the lower floor's doors and windows)
    const gLow = groundLow(F, st.from, st.to, 0.5);
    if (gLow < main - 2.0) {
      const n = Math.floor((len - 1) / 3.6);
      for (let i = 0; i < n; i++) {
        const s = st.from + (len - (n - 1) * 3.6) / 2 + i * 3.6, y = Math.max(lower + 0.1, groundAlong(F, s - 0.6, s + 0.6) + 0.15);
        if (main - 0.4 - y > 1.2) B.box('trim', F, s - 0.6, s + 0.6, 0, 0.06, y, main - 0.4, C.dark);
      }
    }
  }
  if (st.cover < upper + 0.5) {
    // the rooms' windows: 1.6 m wide, a bay of 2.7 m laid out from the stretch's middle
    const mid = (st.from + st.to) / 2, top = upper + 2.55;
    for (let k = -8; k <= 8; k++) {
      const s = mid + k * 2.7;
      if (s - 0.8 < st.from + 0.3 || s + 0.8 > st.to - 0.3) continue;
      glass(B, F, s - 0.8, s + 0.8, upper + 0.55, top);
      B.box('trim', F, s - 0.86, s + 0.86, 0, 0.07, upper + 0.45, upper + 0.55, C.coping);
    }
  }
}

// The old house: the corner quoins, the rosettes under its eaves, the sgraffito animals and the frieze on its road
// front; the ground floor's glazing behind the balconies; the top storey on its roof; two chimneys
function buildOld(B) {
  const p = part('old'), ring = outwardRing(p.ring), line = p.line;
  // the quoins: a strip at each end of the walls' stretches standing free at a corner (narrow enough to leave the
  // windows' surrounds, which keep their margin from a stretch's end)
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    if (F.len < 3) continue;
    for (const st of stretches(p, F)) {
      if (st.cover >= p.top) continue;
      for (const [s0, end] of [[st.from, st.from < 0.05], [st.to - 0.28, st.to > F.len - 0.05]]) {
        if (end) B.decal(F, s0, s0 + 0.28, 0.03, Math.max(groundLow(F, s0, s0 + 0.28, 0.3) - 0.2, st.cover), line, 'quoins');
      }
    }
  }
  for (const d of oldDecals()) B.decal(wallFrame(...d.wall), d.s0, d.s1, 0.03, d.y0, d.y1, d.key, { mirror: !!d.mirror });
  const F = wallFrame(KULM.oldWest.a, KULM.oldWest.b);
  // the ground floor behind the balconies: glazed, a yellow awning over it
  const Bc = KULM.balconies[0];
  glass(B, F, Bc.from + 0.2, F.len - 0.4, 72.35, 75.3);
  B.box('trim', F, Bc.from + 0.1, F.len - 0.3, 0, 0.1, 75.3, 75.45, C.eaves);
  // the top storey: dark boards, glass at its south end and the lookout at the north end of its east side
  const T = KULM.penthouse, tr = outwardRing(T.ring), h0 = T.y0, h1 = T.top - 0.3;
  for (let i = 0; i < tr.length; i++) {
    const G = wallFrame(tr[i], tr[(i + 1) % tr.length]);
    B.box('trim', G, 0, G.len, -0.15, 0, h0, h1, C.pent);
    if (G.n[1] > 0.8) glass(B, G, 0.4, G.len - 0.4, h0 + 0.25, h1 - 0.15); // the south end: all glass
    else if (G.n[0] > 0.8) {
      // the east side: the lookout's big pane at its north end (a is the south end), a window further on
      glass(B, G, G.len - 4.2, G.len - 0.3, h0 + 0.15, h1 - 0.1, 0.1);
      B.box('trim', G, G.len - 4.3, G.len - 0.2, 0, 0.12, h0 + 0.05, h0 + 0.15, C.eaves);
      B.box('trim', G, G.len - 4.3, G.len - 0.2, 0, 0.12, h1 - 0.1, h1, C.eaves);
      glass(B, G, 2.0, 3.4, h0 + 0.7, h1 - 0.3);
    } else if (G.n[0] < -0.8) {
      // the road side: glass at its south end (s = len), two windows
      glass(B, G, G.len - 3.6, G.len - 0.4, h0 + 0.25, h1 - 0.15);
      for (const s of [2.2, 5.6]) glass(B, G, s - 0.6, s + 0.6, h0 + 0.7, h1 - 0.3);
    } else for (let s = 1.6; s < G.len - 1.6; s += 3.2) glass(B, G, s - 0.6, s + 0.6, h0 + 0.7, h1 - 0.3);
  }
  slab(B, offsetRing(tr, T.eaves), () => T.top, 0.3, C.eaves);
  // the chimneys at the north eaves
  const NW = wallFrame([1753.5, -4175.8], [1742.2, -4178.2]);
  for (const s of [3.0, 8.2]) B.box('trim', NW, s - 0.35, s + 0.35, -1.05, -0.4, 85.3, 86.9, C.chimney);
}

// The balconies: a slab, the boarded rail with its geraniums, the side boards; the old house's stack on posts
function buildBalconies(B) {
  for (const Bc of KULM.balconies) {
    const F = wallFrame(Bc.a, Bc.b), o = Bc.out;
    for (const y of Bc.floors) {
      B.box('trim', F, Bc.from, Bc.to, 0, o, y - 0.18, y, C.slab);
      geraniumRail(B, F, Bc.from, Bc.to, o, y);
      for (const s of [Bc.from, Bc.to - 0.06]) B.box('trim', F, s, s + 0.06, 0, o - 0.07, y, y + 0.95, C.board);
    }
    if (Bc.posts) {
      const y0 = groundLow(F, Bc.from, Bc.to, o) - 0.3;
      for (const s of [Bc.from + 0.1, (Bc.from + Bc.to) / 2, Bc.to - 0.1]) B.box('trim', F, s - 0.11, s + 0.11, o - 0.21, o + 0.01, y0, part('old').top, C.post);
    }
  }
}

// The terrace on the road: its deck, a stone base and the boarded rail with geraniums along its open edges, the tin
// canopy on posts by the old house with the restaurant's board, the yellow awning along the restaurant
function buildTerrace(B) {
  const T = KULM.terrace;
  slab(B, T.ring, () => T.deck, 0.9, C.stone, { bucket: 'trim', top: C.deck });
  for (const [a, b, s0, s1] of terraceRails()) {
    const F = wallFrame(a, b);
    if (s1 - s0 < 0.2) continue;
    B.box('trim', F, s0, s1, -0.2, 0.08, groundLow(F, s0, s1, 0) - 0.3, T.deck + 0.3, C.stone);
    geraniumRail(B, F, s0, s1, 0.02, T.deck + 0.3, 0.7);
  }
  // the canopy: a tin roof sloping from the wall, its fascia with the board, two posts at its edge
  const K = T.canopy, F = wallFrame(K.a, K.b);
  B.quad('roof', P(F, K.from, K.y1, K.out), P(F, K.to, K.y1, K.out), P(F, K.to, K.y0, 0), P(F, K.from, K.y0, 0));
  B.quad('trim', P(F, K.to, K.y1 - 0.05, K.out), P(F, K.from, K.y1 - 0.05, K.out), P(F, K.from, K.y0 - 0.05, 0), P(F, K.to, K.y0 - 0.05, 0), undefined, { colour: C.tin });
  B.box('trim', F, K.from, K.to, K.out - 0.06, K.out + 0.04, K.y1 - 0.5, K.y1 + 0.02, C.tin);
  B.decal({ a: onWall(F, 0, K.out + 0.06), u: F.u, n: F.n, len: F.len }, K.from + 0.35, K.to - 0.35, 0, K.y1 - 0.46, K.y1 - 0.04, 'restaurant');
  for (const s of [K.from + 0.25, K.to - 0.25]) B.box('trim', F, s - 0.09, s + 0.09, K.out - 0.34, K.out - 0.16, T.deck, K.y1 - 0.45, C.post);
  // the awning: yellow cloth on its arms
  const A = T.awning;
  B.quad('trim', P(F, A.from, A.y1, A.out), P(F, A.to, A.y1, A.out), P(F, A.to, A.y0, 0.05), P(F, A.from, A.y0, 0.05), undefined, { colour: C.awning });
  B.quad('trim', P(F, A.to, A.y1 - 0.02, A.out), P(F, A.from, A.y1 - 0.02, A.out), P(F, A.from, A.y0 - 0.02, 0.05), P(F, A.to, A.y0 - 0.02, 0.05), undefined, { colour: C.awning });
  B.box('trim', F, A.from, A.to, A.out - 0.03, A.out, A.y1 - 0.25, A.y1, C.awning);
}

// The terrace towards the railway: the deck at the dining room's floor on posts, its rail with geraniums, yellow awnings
// over the glazing, steps down at its south end
function buildDeck(B) {
  const D = KULM.deck;
  D.walls.forEach(([a, b], i) => {
    const F = wallFrame(a, b), y = D.y;
    B.box('trim', F, 0, F.len, 0, D.out, y - 0.25, y, C.deck);
    geraniumRail(B, F, 0, F.len, D.out, y);
    if (i === D.walls.length - 1) B.box('trim', F, F.len - 0.07, F.len, 0, D.out, y, y + 0.95, C.board);
    for (let s = 0.2; s <= F.len - 0.1; s += Math.max(2.5, (F.len - 0.4) / Math.round((F.len - 0.4) / 3))) {
      B.box('trim', F, s - 0.1, s + 0.1, D.out - 0.3, D.out - 0.1, groundHeight(...onWall(F, s, D.out - 0.2)) - 0.3, y - 0.25, C.post);
    }
    // the awnings over the dining room's glazing (under the balcony)
    B.quad('trim', P(F, 0.3, 74.15, 1.9), P(F, F.len - 0.3, 74.15, 1.9), P(F, F.len - 0.3, 74.8, 0.05), P(F, 0.3, 74.8, 0.05), undefined, { colour: C.awning });
    B.quad('trim', P(F, F.len - 0.3, 74.13, 1.9), P(F, 0.3, 74.13, 1.9), P(F, 0.3, 74.78, 0.05), P(F, F.len - 0.3, 74.78, 0.05), undefined, { colour: C.awning });
    B.box('trim', F, 0.3, F.len - 0.3, 1.87, 1.9, 73.9, 74.15, C.awning);
  });
  // the steps down from the deck's south end
  const [a, b] = D.walls[0], F = wallFrame(a, b), n = 12;
  const g = groundHeight(...onWall(F, -4.2, D.out / 2)), rise = (D.y - g) / n;
  for (let i = 1; i <= n; i++) B.box('trim', F, -i * 0.35, -(i - 1) * 0.35, 0.3, D.out - 0.2, g - 0.4, D.y - i * rise, C.deck);
}

// The new wing: the plinth, the slats over three floors with their windows (the west face two boxes with a white
// strip between them, the south-west face a column of windows at its west end and the emblem and the name over the
// rest), the white face over the link, the coping; its top storey with big windows; the glass rail on the roof terrace
function buildWing(B) {
  const p = part('wing'), ring = outwardRing(p.ring), [t0, t1] = p.timber, Fc = KULM.faces;
  // the plinth under the slats: grey concrete, dark windows and doors in it
  const plinth = (F, s0, s1, y0) => {
    B.box('trim', F, s0, s1, -0.05, 0.05, y0, t0, C.plinth);
    const len = s1 - s0, gHi = groundAlong(F, s0, s1), n = Math.floor((len - 0.6) / 3.4);
    for (let k = 0; k < n; k++) {
      const s = s0 + (len - (n - 1) * 3.4) / 2 + k * 3.4;
      for (let y = t0 - 0.45; y - 2.1 > gHi; y -= 3.0) B.box('trim', F, s - 0.55, s + 0.55, 0.05, 0.08, Math.max(y - 2.0, gHi + 0.1), y, C.dark);
    }
  };
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    if (F.len < 0.05) continue;
    B.box('trim', F, -0.04, F.len + 0.04, -0.25, 0.06, p.top - 0.15, p.top + 0.08, C.coping);
    if (isWall(F, Fc.south)) {
      // the white face over the link: closed
      for (const st of stretches(p, F)) if (st.cover < p.top) plaster(B, F, st.from, st.to, Math.max(BASE, st.cover), p.top, p.top, 85.1, false);
      continue;
    }
    if (isWall(F, Fc.west)) {
      // two boxes of slats (two columns each), the white strip between them set back
      const [r0, r1] = Fc.west.strip, back = Fc.west.back;
      plinth(F, 0, F.len, BASE);
      for (const [a, b] of [[0, r0], [r1, F.len]]) { const m = (a + b) / 2; timber(B, F, a, m, t0, t1, true); timber(B, F, m, b, t0, t1, true); }
      plaster(B, { a: onWall(F, 0, -back), u: F.u, n: F.n, len: F.len }, r0, r1, t0, t1, t1, t1, true);
      timber(B, { a: onWall(F, r0), u: [-F.n[0], -F.n[1]], n: F.u, len: back }, 0, back, t0, t1, false);
      timber(B, { a: onWall(F, r1, -back), u: F.n, n: [-F.u[0], -F.u[1]], len: back }, 0, back, t0, t1, false);
      continue;
    }
    if (isWall(F, Fc.k)) {
      // a column of windows at its west end, the emblem and the name over the closed rest
      const [c0, c1] = Fc.k.column, K = Fc.k.k, N = Fc.k.name;
      plinth(F, 0, F.len, BASE);
      timber(B, F, c0, c1, t0, t1, true);
      timber(B, F, c1, F.len, t0, t1, false);
      B.decal(F, K.s - K.size / 2, K.s + K.size / 2, 0.04, K.y0, K.y0 + K.size, 'k');
      B.decal(F, N.s - N.w / 2, N.s + N.w / 2, 0.04, N.y0, N.y1, 'name');
      continue;
    }
    for (const st of stretches(p, F)) {
      if (st.cover >= p.top - 0.05) continue;
      const len = st.to - st.from;
      if (st.cover < t0) plinth(F, st.from, st.to, Math.max(BASE, st.cover));
      // (a column of windows in each quad of ~3.9 m)
      const n = Math.max(1, Math.round(len / 3.9)), ys = Math.max(t0, st.cover);
      for (let k = 0; k < n; k++) timber(B, F, st.from + (k * len) / n, st.from + ((k + 1) * len) / n, ys, t1, len / n >= 2.1);
    }
  }
  flatRoof(B, ring, p.top + 0.08);
  // the glass rail round the roof terrace over the south-west corner
  const Kf = wallFrame(Fc.k.a, Fc.k.b), Wf = wallFrame(Fc.west.a, Fc.west.b);
  glass(B, Kf, 0.1, Kf.len - 0.2, p.top + 0.08, p.top + 1.1, -0.15);
  glass(B, Wf, Fc.west.strip[1], Wf.len - 0.1, p.top + 0.08, p.top + 1.1, -0.15);
  // the top storey: white, big windows in dark frames, a grey coping
  const T = part('wingTop'), tr = outwardRing(T.ring);
  for (let i = 0; i < tr.length; i++) {
    const F = wallFrame(tr[i], tr[(i + 1) % tr.length]);
    if (F.len < 0.05) continue;
    plaster(B, F, 0, F.len, T.floor, T.top, T.top, 85.1, false);
    const n = Math.floor(F.len / 3.4);
    for (let k = 0; k < n; k++) {
      const s = (F.len - (n - 1) * 3.4) / 2 + k * 3.4;
      glass(B, F, s - 0.95, s + 0.95, T.floor + 0.35, T.top - 0.3, 0.08);
      B.box('trim', F, s - 1.02, s + 1.02, 0, 0.05, T.floor + 0.28, T.top - 0.24, C.dark);
    }
    B.box('trim', F, -0.04, F.len + 0.04, -0.25, 0.06, T.top - 0.12, T.top + 0.1, C.coping);
  }
  flatRoof(B, tr, T.top + 0.1);
}

// The glazed bridge from the new wing to the old house: a floor and a roof, glass sides with yellow steel trusses
function buildBridge(B) {
  const G = KULM.bridge, x0 = G.x - G.w / 2, x1 = G.x + G.w / 2;
  const sides = [wallFrame([x0, G.z0], [x0, G.z1]), wallFrame([x1, G.z1], [x1, G.z0])];
  for (const F of sides) {
    glass(B, F, 0, F.len, G.y0 + 0.25, G.y1 - 0.25, 0);
    for (const [y0, y1] of [[G.y0, G.y0 + 0.25], [G.y1 - 0.25, G.y1]]) B.box('trim', F, 0, F.len, 0, 0.12, y0, y1, C.steel);
    const n = 4, d = F.len / n;
    for (let k = 0; k < n; k++) {
      strip(B, F, k * d, G.y0 + 0.2, (k + 0.5) * d, G.y1 - 0.2, 0.13, 0.16, C.steel);
      strip(B, F, (k + 0.5) * d, G.y1 - 0.2, (k + 1) * d, G.y0 + 0.2, 0.13, 0.16, C.steel);
    }
    for (let k = 0; k <= n; k++) B.box('trim', F, Math.max(0, k * d - 0.08), Math.min(F.len, k * d + 0.08), 0, 0.14, G.y0, G.y1, C.steel);
  }
  const ring = [[x0, G.z0], [x1, G.z0], [x1, G.z1], [x0, G.z1]];
  slab(B, ring, () => G.y1 + 0.15, 0.15, C.coping);
  slab(B, ring, () => G.y0, 0.3, C.coping, { bucket: 'trim', top: C.coping });
}

// The flag on its pole on the terrace, the banner on both sides
function buildFlag(B) {
  const Fl = KULM.flag, y = groundHeight(Fl.x, Fl.z), top = y + Fl.pole;
  const F = { a: [Fl.x, Fl.z], u: [0, 1], n: [-1, 0], len: 0 };
  B.box('trim', F, -0.07, 0.07, -0.07, 0.07, y - 0.3, top, C.pole);
  B.box('trim', F, 0, Fl.w + 0.1, -0.03, 0.03, top - 0.35, top - 0.29, C.pole);
  const front = { a: [Fl.x, Fl.z + 0.08], u: [0, 1], n: [-1, 0] }, back = { a: [Fl.x, Fl.z + 0.08 + Fl.w], u: [0, -1], n: [1, 0] };
  B.decal(front, 0, Fl.w, 0.02, top - 0.35 - Fl.h, top - 0.35, 'flag', { fly: 1, hang: true });
  B.decal(back, 0, Fl.w, 0.02, top - 0.35 - Fl.h, top - 0.35, 'flag', { mirror: true, fly: -1, hang: true });
}

// The low front: its glazed door in the middle of its road front
function buildLowFront(B) {
  const F = wallFrame([1738.3, -4181.4], [1735.5, -4169.2]), m = F.len / 2, y = groundAlong(F, m - 1.4, m + 1.4) + 0.05;
  glass(B, F, m - 1.2, m + 1.2, y, y + 2.45, 0.11);
  B.box('trim', F, m - 1.32, m + 1.32, 0, 0.08, y, y + 2.57, C.eaves);
  B.box('trim', F, m - 1.6, m + 1.6, 0, 0.9, y - 0.5, y, C.stone);
}

/**
 * Builds the Hotel Kulm into `scene`. Returns { group, colliders }: the walls' colliders are js/buildings.js' on the
 * registered outlines; these are the terrace's rail, the deck's outer edge, the free posts and the flag's pole.
 */
export function buildKulm(scene) {
  const root = new THREE.Group();
  root.name = 'Hotel Kulm';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: ['plaster', 'timber'], name: 'Kulm' }), M = materials();
  for (const p of KULM.parts) if (p.kind === 'punched' || p.kind === 'wing') buildPart(B, p);
  buildOld(B);
  buildBalconies(B);
  buildTerrace(B);
  buildDeck(B);
  buildWing(B);
  buildBridge(B);
  buildFlag(B);
  buildLowFront(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('kulm', { group: root, colliders: kulmColliders(groundHeight) });
}
