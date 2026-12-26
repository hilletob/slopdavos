import * as THREE from 'three/webgpu';
import { attribute } from 'three/tsl';
import { drapeOverlay, groundHeight } from './terrain.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, litWindow, nightGlow, twoTones, worldNoise } from './building-kit.js';
import { floor as down, uv, vec3 } from 'three/tsl';
import { snowLies } from './season.js';
import { UNOLD as U, corner, inset, onWall, wallFrame } from './unold-data.js';

export { U as UNOLD };

// js/unold.js
// The Nino Unold garage at the level crossing in Davos Dorf (js/unold-data.js says where everything is and after which
// pictures): two blocks of flats in salmon render under flat roofs with wide eaves, a gable of sheet metal and a red glazed
// bay in the front of each, more red bays at the corner of the northern one; between and under them the showroom behind
// glass, its long white canopy with the name; the terrace on its white wall, the low workshop with a canopy of its own, the
// charging bays, the pylon and the flags. Meshes: render (vertex colours), roofs, glass, trim, lettering, the bays' paint.

const C = {
  salmon: [0.56, 0.41, 0.335], white: [0.66, 0.66, 0.64], fascia: [0.085, 0.075, 0.07], soffit: [0.33, 0.28, 0.23], red: [0.4, 0.018, 0.022], frame: [0.62, 0.62, 0.6], dark: [0.035, 0.037, 0.04],
  concrete: [0.4, 0.4, 0.37], rough: [0.25, 0.24, 0.21], metal: [0.2, 0.235, 0.24], blind: [0.5, 0.5, 0.48], green: [0.045, 0.09, 0.03], awning: [0.5, 0.17, 0.05], steel: [0.4, 0.41, 0.42],
  blue: [0.045, 0.2, 0.5], ev: [0.02, 0.27, 0.12], yellow: [0.75, 0.6, 0.03], brown: [0.2, 0.12, 0.07]
};
const ATLAS_SIZE = [1024, 256];
export const ATLAS = { name: [0, 0, 700, 100], mini: [704, 0, 128, 100], round: [836, 0, 100, 100], pylon: [0, 104, 512, 150], address: [516, 104, 300, 60] };

function lettering() {
  const { canvas, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS), FONT = 'Helvetica, Arial, sans-serif';
  // (a disc in blue and white quarters in a dark ring, as it reads from across the street)
  const disc = (x, y, r) => {
    g.fillStyle = '#22262b'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#f4f6f7' : '#2f86c9'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r * 0.6, (k * Math.PI) / 2, ((k + 1) * Math.PI) / 2); g.fill(); }
  };
  const plate = (w, h) => { g.fillStyle = '#e4e6e6'; g.fillRect(0, 0, w, h); };
  g.textBaseline = 'middle';
  cell('name', (w, h) => { plate(w, h); disc(56, h / 2, 38); g.fillStyle = '#9aa0a4'; g.fillRect(112, 0, 4, h); g.fillStyle = '#6f8fa8'; g.font = `62px ${FONT}`; g.textAlign = 'left'; g.fillText('Nino Unold AG', 170, h / 2 + 3, w - 190); });
  cell('mini', (w, h) => { plate(w, h); g.fillStyle = '#1b1d1f'; g.font = `bold 30px ${FONT}`; g.textAlign = 'left'; g.fillText('MINI', 12, 34, w - 20); g.fillText('SERVICE', 12, 68, w - 20); });
  cell('round', (w, h) => { plate(w, h); disc(w / 2, h / 2, 40); });
  // (lying: turned upright on the pylon)
  cell('pylon', (w, h) => { plate(w, h); g.save(); g.translate(0, h); g.rotate(-Math.PI / 2); g.fillStyle = '#1b1d1f'; g.textAlign = 'left'; g.font = `bold 27px ${FONT}`; g.fillText('BMW', 18, 40, h - 30); g.fillText('Service', 18, 72, h - 30); g.font = `13px ${FONT}`; g.fillStyle = '#4a4f54'; g.fillText('Nino Unold AG', 18, 330, h - 30); g.fillText('Flüelastrasse 2', 18, 470, h - 30); g.restore(); });
  cell('address', (w, h) => { plate(w, h); g.fillStyle = '#4a4f54'; g.font = `20px ${FONT}`; g.textAlign = 'left'; g.fillText('Nino Unold AG', 14, 20); g.fillText('Flüelastrasse 2', 14, 44); });
  return canvasTexture(canvas);
}

function materials() {
  const M = {}, colour = attribute('color', 'vec3');
  M.roof = SIMPLE_SKINS.snowRoof([0.2, 0.195, 0.185], 0.95);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 });
  M.metal = SIMPLE_SKINS.snowRoof(C.metal, 0.45, 0.4);
  if (QUALITY.simpleMaterials) {
    M.wall = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.93, metalness: 0 });
    M.glass = SIMPLE_SKINS.glow([0.05, 0.065, 0.075], 0.15, 0.6, [1.0, 0.76, 0.48], 0.32);
  } else {
    M.wall = new THREE.MeshStandardNodeMaterial({ roughness: 0.93, metalness: 0 }); M.wall.colorNode = colour.mul(worldNoise(0.35).mul(0.12).add(0.93));
    M.glass = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.5 }); M.glass.colorNode = vec3(0.03, 0.04, 0.047).add(worldNoise(0.12).mul(0.05));
    M.glass.emissiveNode = litWindow(down(uv().x), down(uv().y), 71, { share: 0.5, late: 0.12, tone: twoTones([1.0, 0.72, 0.42], [1.0, 0.87, 0.68], 0.6) }).mul(nightGlow());
  }
  return M;
}
/** The bays' paint: on the ground, gone under the snow */
function paintMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0, transparent: true, depthWrite: false });
  m.colorNode = attribute('color', 'vec3'); m.opacityNode = snowLies().mul(0.95).oneMinus();
  Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  return m;
}

// --- The pieces --------------------------------------------------------------------------------------------------------------
let cellNo = 0;
const at = (F, s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
const panel = (B, name, F, s0, s1, o, y0, y1, colour) => B.quad(name, at(F, s0, o, y0), at(F, s1, o, y0), at(F, s1, o, y1), at(F, s0, o, y1), undefined, { colour });
function pane(B, F, s0, s1, o, y0, y1, cell = cellNo++) {
  const u = cell % 37 + 0.5, v = Math.floor(cell / 37) + 0.5;
  B.quad('glass', at(F, s0, o, y0), at(F, s1, o, y0), at(F, s1, o, y1), at(F, s0, o, y1), [[u, v], [u, v], [u, v], [u, v]]);
}
/** A flat face over a ring, up (1) or down (−1) */
function cap(B, ring, y, dir, bucket, colour = null) {
  for (const t of THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
    const [a, b, c] = t.map((i) => ring[i]), up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0;
    B.tri(bucket, ...(up === dir > 0 ? [a, b, c] : [a, c, b]).map(([x, z]) => [x, y, z]), undefined, { colour });
  }
}
/** The upright sides of a ring that runs as walls do (js/unold-data.js corner) */
function sides(B, ring, y0, y1, colour, { bucket = 'trim', skip = [], open = false } = {}) {
  for (let i = 0; i < ring.length - (open ? 1 : 0); i++) if (!skip.includes(i)) { const F = wallFrame(ring[i], ring[(i + 1) % ring.length]); if (F.len > 0.02) panel(B, bucket, F, 0, F.len, 0, y0, y1, colour); }
}
/** A slab or a box over a ring */
function prism(B, ring, y0, y1, colour, { top = 'trim', under = true, bucket = 'trim' } = {}) {
  sides(B, ring, y0, y1, colour, { bucket }); cap(B, ring, y1, 1, top, top === 'trim' ? colour : null); if (under) cap(B, ring, y0, -1, 'trim', colour);
}
/** A window: `w` wide about s, its sill at y; a frame, one or two panes, the box of its blind over it, now and then let down */
function win(B, F, s, y, w, h, k) {
  const a = s - w / 2, b = s + w / 2;
  panel(B, 'trim', F, a - 0.07, b + 0.07, 0.035, y - 0.07, y + h + 0.07, C.frame);
  B.box('trim', F, a - 0.1, b + 0.1, 0, 0.09, y - 0.12, y - 0.06, C.frame);
  const n = w > 1.1 ? 2 : 1, cell = cellNo++, shut = w > 1.1 && k % 5 === 2 ? 1 : k % 4 === 1 ? 0.4 : 0;
  if (shut < 1) for (let i = 0; i < n; i++) pane(B, F, a + (w * i) / n + 0.04, a + (w * (i + 1)) / n - 0.04, 0.05, y, y + h * (1 - shut), cell);
  if (shut) panel(B, 'trim', F, a, b, 0.065, y + h * (1 - shut), y + h, C.blind);
}
/** A glazed bay in red frames over the storeys' feet `floors`: at every storey a red panel under the panes */
function redBay(B, F, s0, s1, floors, storey, cols, top) {
  const y0 = floors[0], w = (s1 - s0) / cols;
  B.box('trim', F, s0, s1, 0, 0.12, y0, top, C.red);
  for (const y of floors) for (let c = 0; c < cols; c++) { const hi = Math.min(y + storey - 0.05, top - 0.08); if (hi > y + 1) pane(B, F, s0 + c * w + 0.06, s0 + (c + 1) * w - 0.06, 0.135, y + 0.98, hi); }
}

/** One block of flats: `K` of UNOLD.blocks */
function block(B, K) {
  const { ring, top, storey, floors, walls, low, back, dormer } = K, inner = inset(ring, U.eaves), n = ring.length, eave = top - 0.42;
  const wallOf = (i) => wallFrame(inner[i], inner[(i + 1) % n]);
  // the roof's slab, cut open where the gable stands
  const D = wallFrame(ring[dormer.wall], ring[(dormer.wall + 1) % n]), lip = [];
  ring.forEach((p, i) => { lip.push(p); if (i === dormer.wall) lip.push(...[[dormer.s0, 0], [dormer.s0, -U.eaves - 0.05], [dormer.s1, -U.eaves - 0.05], [dormer.s1, 0]].map(([s, o]) => onWall(D, s, o))); });
  const plan = lip.filter((p, i) => { const q = lip[(i + 1) % lip.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.02; });
  cap(B, plan, top, 1, 'roof'); cap(B, plan, eave, -1, 'trim', C.soffit); sides(B, plan, eave, top, C.fascia);
  // the gable: two slopes of sheet metal from the eaves back into the roof, the triangle of the wall under them
  { const { s0, s1, rise, deep } = dormer, m = (s0 + s1) / 2, y = top + 0.02, o0 = 0.02, o1 = -deep, wall = -U.eaves;
    const L = at(D, s0, o0, y), R = at(D, s1, o0, y), P = at(D, m, o0, y + rise), Lb = at(D, s0, o1, y), Rb = at(D, s1, o1, y), Pb = at(D, m, o1, y + rise), low_ = (p) => [p[0], p[1] - 0.3, p[2]];
    B.quad('metal', L, P, Pb, Lb); B.quad('metal', P, R, Rb, Pb); B.tri('metal', Rb, Lb, Pb);
    B.quad('trim', low_(P), low_(L), low_(Lb), low_(Pb), undefined, { colour: C.soffit }); B.quad('trim', low_(R), low_(P), low_(Pb), low_(Rb), undefined, { colour: C.soffit });
    B.quad('trim', low_(L), low_(P), P, L, undefined, { colour: C.fascia }); B.quad('trim', low_(P), low_(R), R, P, undefined, { colour: C.fascia });
    B.quad('wall', at(D, s0, wall, eave - 0.1), at(D, s1, wall, eave - 0.1), at(D, s1, wall, y), at(D, s0, wall, y), undefined, { colour: C.salmon });
    B.tri('wall', at(D, s0, wall, y), at(D, s1, wall, y), at(D, m, wall, y + rise), undefined, { colour: C.salmon });
    // its glazing runs up into the gable's point
    const g = dormer.half, F = wallOf(dormer.wall), q = onWall(D, m, wall), mid = (q[0] - F.a[0]) * F.u[0] + (q[1] - F.a[1]) * F.u[1], yy = eave - 0.1, tip = y + rise * 0.62, sh = y + rise * 0.62 - g * 0.62;
    redBay(B, F, mid - g, mid + g, floors, storey, 2, yy);
    B.quad('trim', at(F, mid - g, 0.12, yy), at(F, mid + g, 0.12, yy), at(F, mid + g, 0.12, sh), at(F, mid - g, 0.12, sh), undefined, { colour: C.red }); B.tri('trim', at(F, mid - g, 0.12, sh), at(F, mid + g, 0.12, sh), at(F, mid, 0.12, tip), undefined, { colour: C.red });
    for (const e of [-1, 1]) { const u = cellNo++ % 37 + 0.5, a = e < 0 ? [mid - g + 0.07, mid - 0.05] : [mid + 0.05, mid + g - 0.07], h = (s) => tip - 0.12 - (Math.abs(s - mid) / g) * (tip - sh); B.quad('glass', at(F, a[0], 0.14, yy + 0.1), at(F, a[1], 0.14, yy + 0.1), at(F, a[1], 0.14, h(a[1])), at(F, a[0], 0.14, h(a[0])), [[u, 0.5], [u, 0.5], [u, 0.5], [u, 0.5]]); }
  }
  // the walls and what is in them
  walls.forEach((w, i) => {
    const F = wallOf(i), foot = w.foot ?? low;
    if (foot < back) panel(B, 'wall', F, 0, F.len, 0, foot, back, w.base === 'salmon' ? C.salmon : C.white);
    panel(B, 'wall', F, 0, F.len, 0, Math.max(foot, back), eave, C.salmon);
    if (w.red) redBay(B, F, 0.06, F.len - 0.06, floors, storey, w.red, eave);
    floors.forEach((y, f) => (w.wins || []).forEach(([s, kind], j) => { const big = kind === 'big'; win(B, F, s, y + (big ? 0.95 : 1.35), big ? 1.55 : 0.8, big ? 1.4 : 0.85, i * 7 + f * 3 + j); }));
    for (const [s, y, ww, h] of w.low || []) win(B, F, s, y, ww, h, 0);
  });
  return { inner, wallOf, eave };
}

/** A stack of concrete balconies: `plan` a ring of world points; `glazed`: closed in with panes up to the next one */
function balconies(B, plan, floors, colour, { rail = 1, glazed = 0, skip = [] } = {}) {
  for (const y of floors) {
    prism(B, plan, y - 0.2, y + 0.02, colour);
    plan.forEach((p, i) => {
      if (skip.includes(i)) return;
      const F = wallFrame(p, plan[(i + 1) % plan.length]);
      B.box('trim', F, 0, F.len, -0.1, 0.02, y, y + rail, colour);
      if (!glazed) return;
      panel(B, 'glass', F, 0.35, F.len - 0.35, 0.035, y + 0.22, y + rail - 0.28, null);
      const n = Math.max(2, Math.round(F.len / 1));
      for (let k = 0; k < n; k++) pane(B, F, (F.len * k) / n + 0.03, (F.len * (k + 1)) / n - 0.03, -0.03, y + rail, y + glazed);
      B.box('trim', F, 0, F.len, -0.06, 0.02, y + glazed, y + glazed + 0.06, C.frame);
    });
  }
}
/** Glass from the ground up between dark posts */
function shopfront(B, F, s0, s1, y0, y1, width = 2.6) {
  const n = Math.max(1, Math.round((s1 - s0) / width)), w = (s1 - s0) / n;
  panel(B, 'trim', F, s0, s1, 0.02, y0 - 0.6, y1, C.dark);
  for (let k = 0; k < n; k++) pane(B, F, s0 + k * w + 0.07, s0 + (k + 1) * w - 0.07, 0.05, y0 + 0.18, y1 - 0.1);
}

export function buildUnold(scene) {
  const root = new THREE.Group(), B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, name: 'Unold' }), M = materials(), colliders = [];
  root.name = 'Nino Unold garage'; root.userData.terrain = 'absolute';
  cellNo = 0;
  const [south, north] = U.blocks, A = block(B, south), N = block(B, north), G = (p) => groundHeight(p[0], p[1]);

  // The glazed loggias round the southern block's corner, the balconies at the northern one's end and over the stream
  { const { wall, from, to } = U.loggia, W = A.wallOf(wall), V = A.wallOf(wall + 1), c = corner(W, V, 1.1);
    balconies(B, [onWall(W, from, -0.05), onWall(W, from, 1.1), c, onWall(V, to, 1.1), onWall(V, to, -0.05), onWall(V, 0, -0.05)], south.floors, C.concrete, { glazed: south.storey - 0.26, skip: [4, 5] }); }
  for (const { block: k, wall, s0, s1, out, cut = 0 } of U.balconies) {
    const F = (k ? N : A).wallOf(wall);
    balconies(B, [onWall(F, s0, -0.05), onWall(F, s0, out - cut), ...(cut ? [onWall(F, s0 + cut, out), onWall(F, s1 - cut, out)] : [onWall(F, s1, out)]), ...(cut ? [onWall(F, s1, out - cut)] : []), onWall(F, s1, -0.05)], (k ? north : south).floors, C.rough, { skip: [cut ? 5 : 3] });
  }
  { const F = N.wallOf(U.awning.wall), y = north.floors[0] + 2.3, { s0, s1 } = U.awning; B.quad('trim', at(F, s0, 1.9, y - 0.5), at(F, s1, 1.9, y - 0.5), at(F, s1, 0.05, y), at(F, s0, 0.05, y), undefined, { colour: C.awning }); B.quad('trim', at(F, s1, 1.9, y - 0.53), at(F, s0, 1.9, y - 0.53), at(F, s0, 0.05, y - 0.03), at(F, s1, 0.05, y - 0.03), undefined, { colour: C.awning }); }

  // The showroom: its roof and canopy in one, the glass set back under it, the way through beside the southern block
  const H = U.hall;
  cap(B, H.roof, H.top, 1, 'roof'); cap(B, H.roof, H.under, -1, 'trim', C.white); sides(B, H.roof, H.under, H.top, C.white, { skip: H.inside });
  H.front.slice(0, -1).forEach((p, i) => {
    const F = wallFrame(p, H.front[i + 1]), y0 = Math.min(G(p), G(H.front[i + 1])) - 0.05;
    panel(B, 'wall', F, 0, F.len, 0, y0 - 1, H.under, C.white);
    for (const [s0, s1] of H.glass[i]) shopfront(B, F, s0, s1, y0, H.under - 0.35);
    for (const [s0, s1] of H.dark[i]) { panel(B, 'trim', F, s0, s1, 0.02, y0, y0 + 2.6, C.dark); }
    for (const [s0, s1] of H.doors[i]) { B.box('trim', F, s0, s1, 0, 0.9, y0 - 0.4, y0 + 2.9, C.dark); for (const k of [0, 1, 2, 3]) pane(B, F, s0 + 0.1 + (k * (s1 - s0 - 0.2)) / 4, s0 + 0.06 + ((k + 1) * (s1 - s0 - 0.2)) / 4, 0.92, y0 + 0.08, y0 + 2.6); }
    for (const [s, y] of H.plates[i]) B.decal(F, s, s + 1.5, 0.03, y0 + y, y0 + y + 0.3, 'address');
  });
  for (const [x, z] of H.posts) { const f = { a: [x, z], u: [1, 0], n: [0, 1], len: 1 }; B.box('trim', f, -0.09, 0.09, -0.09, 0.09, G([x, z]) - 0.3, H.under, C.dark); }
  // (the wall over the stream)
  H.back.slice(0, -1).forEach((p, i) => { const F = wallFrame(p, H.back[i + 1]); panel(B, 'wall', F, 0, F.len, 0, 0.6, H.top, C.white); for (let s = 1.8; s < F.len - 1.2; s += 3.4) win(B, F, s, 4.1, 1.5, 0.9, 0); });

  // The terrace on its white wall, green on it; the garages at its end, the low wing towards the stream
  const T = U.terrace;
  cap(B, T.ring, T.top, 1, 'roof'); T.edge.slice(0, -1).forEach((p, i) => { const F = wallFrame(p, T.edge[i + 1]); B.box('wall', F, 0, F.len, -0.22, 0, 1, T.top + 0.35, C.white); for (let s = 1.1; s < F.len - 1; s += 2.3) { const h = 0.45 + 0.35 * Math.abs(Math.sin(s * 2.7)); B.box('trim', F, s - 0.95, s + 0.95, -1.1, -0.35, T.top, T.top + h, (Math.round(s * 3) % 4) ? C.green : C.brown); } });
  for (const b of U.boxes) {
    prism(B, b.ring, 0.8, b.top, C.white, { top: 'roof', under: false, bucket: 'wall' });
    b.ring.forEach((p, i) => { const F = wallFrame(p, b.ring[(i + 1) % b.ring.length]); if (F.len > 0.6) B.box('trim', F, 0, F.len, -0.25, 0.06, b.top - 0.12, b.top + (b.parapet ?? 0.12), b.parapet ? C.white : C.fascia); });
    for (const g of b.gates || []) { const F = wallFrame(b.ring[g.wall], b.ring[(g.wall + 1) % b.ring.length]), y0 = Math.min(G(onWall(F, g.s0, 0.4)), G(onWall(F, g.s1, 0.4))); if (g.glass) shopfront(B, F, g.s0, g.s1, y0, y0 + g.h, g.w ?? 2.6); else { panel(B, 'trim', F, g.s0, g.s1, 0.03, y0 - 0.4, y0 + g.h, C.steel); for (let y = 0.6; y < g.h; y += 0.6) panel(B, 'trim', F, g.s0, g.s1, 0.04, y0 + y, y0 + y + 0.03, C.dark); } }
    for (const w of b.wins || []) { const F = wallFrame(b.ring[w.wall], b.ring[(w.wall + 1) % b.ring.length]); for (let s = w.from; s <= w.to; s += w.step) win(B, F, s, w.y, w.w, w.h, 0); }
  }
  prism(B, U.porch.ring, U.porch.under, U.porch.top, C.white, { top: 'roof' });
  for (const [x, z] of U.porch.posts) B.box('trim', { a: [x, z], u: [1, 0], n: [0, 1], len: 1 }, -0.09, 0.09, -0.09, 0.09, G([x, z]) - 0.3, U.porch.under, C.dark);

  // The names on the canopies' edges, the pylon, the flags
  for (const { on: [a, b], s, y, w, h, key } of U.signs) { const F = wallFrame(a, b); B.box('trim', F, s, s + w, 0, 0.16, y, y + h, C.steel); B.decal(F, s, s + w, 0.17, y, y + h, key); }
  { const [x, z] = U.pylon.at, y = G([x, z]), c = Math.cos(U.pylon.yaw), s = Math.sin(U.pylon.yaw), w = 1.5, F = { a: [x - c * w / 2, z + s * w / 2], u: [c, -s], n: [s, c], len: w }, K = { a: onWall(F, w, -0.3), u: [-c, s], n: [-s, -c], len: w };
    B.box('trim', F, 0, w, -0.3, 0, y - 0.4, y + 5, C.white);
    const [ax, ay, aw, ah] = ATLAS.pylon, [Wd, Ht] = ATLAS_SIZE, u0 = ax / Wd, u1 = (ax + aw) / Wd, v0 = 1 - (ay + ah) / Ht, v1 = 1 - ay / Ht;
    for (const q of [F, K]) B.quad('decal', at(q, 0, 0.02, y), at(q, w, 0.02, y), at(q, w, 0.02, y + 5), at(q, 0, 0.02, y + 5), [[u1, v0], [u1, v1], [u0, v1], [u0, v0]].map(([a, b], i) => (void i, [a, b])));
    colliders.push({ minX: x - 0.8, maxX: x + 0.8, minZ: z - 0.8, maxZ: z + 0.8, baseY: y, minY: y, maxY: y + 5, obb: { cx: x, cz: z, hx: w / 2, hz: 0.18, cs: c, sn: s } }); }
  for (const [x, z] of U.flags) {
    const y = G([x, z]), f = { a: [x, z], u: [0.8, 0.6], n: [-0.6, 0.8], len: 1 }, k = { a: onWall(f, 1.15, 0), u: [-0.8, -0.6], n: [0.6, -0.8], len: 1 };
    B.box('trim', f, -0.04, 0.04, -0.04, 0.04, y - 0.4, y + 6.6, C.steel);
    for (const [F, a, b, pole] of [[f, 0.06, 1.15, 1], [k, 0, 1.09, -1]]) B.fly(at(F, a, 0.01, y + 3.6), at(F, b, 0.01, y + 3.6), at(F, b, 0.01, y + 6.5), at(F, a, 0.01, y + 6.5), null, { pole, colour: [0.72, 0.73, 0.74] });
  }
  // The chargers at the blue bays
  for (const [x, z] of U.chargers) { const y = G([x, z]), f = { a: [x, z], u: [0.72, -0.69], n: [0.69, 0.72], len: 1 }; B.box('trim', f, -0.35, 0.35, -0.3, 0.3, y - 0.2, y + 1.95, C.white); panel(B, 'trim', f, -0.24, 0.24, 0.31, y + 0.9, y + 1.6, C.dark); panel(B, 'trim', f, -0.15, 0.15, 0.32, y + 1.25, y + 1.5, C.blue); colliders.push({ minX: x - 0.45, maxX: x + 0.45, minZ: z - 0.45, maxZ: z + 0.45, baseY: y, minY: y, maxY: y + 1.95 }); }

  M.decal = decalMaterial(lettering());
  root.add(...B.meshes(M));

  // The bays' paint, laid on the ground
  const pos = [], col = [], put = (ring, c) => { for (const t of THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), [])) { const [a, b, d] = t.map((i) => ring[i]), up = (b[1] - a[1]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[1] - a[1]) > 0; for (const p of up ? [a, b, d] : [a, d, b]) { pos.push(p[0], 0, p[1]); col.push(...c); } } };
  const line = ([a, b]) => { const F = wallFrame(a, b); put([onWall(F, 0, 0.07), onWall(F, F.len, 0.07), onWall(F, F.len, -0.07), onWall(F, 0, -0.07)], C.yellow); };
  put(U.forecourt, [0.045, 0.046, 0.05]);
  for (const b of U.bays) { put(b.ring, C[b.colour]); b.ring.forEach((p, i) => line([p, b.ring[(i + 1) % b.ring.length]])); b.lines.forEach(line); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const paint = new THREE.Mesh(drapeOverlay(g, { fit: true, lift: 0.045 }), paintMaterial());
  paint.name = 'Unold bays'; paint.receiveShadow = true; paint.renderOrder = 1; root.add(paint);
  scene.add(root);
  return { group: root, colliders };
}
