import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, floor, fract, hash, max, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { addLevelArea, groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, worldNoise } from './building-kit.js';
import {
  FLUEELA_HOSPIZ, annexWalls, at, deckRing, groundOutlines, onWall, railRuns, roofAt, roofPlanes, toLocal, wallFrame, walls
} from './flueela-hospiz-data.js';

export { FLUEELA_HOSPIZ };

// The Passhotel Flüela Hospiz on the Flüelapass rebuilt by hand (js/flueela-hospiz-data.js), standing in for its two
// swissBUILDINGS3D volumes, which the streamed tiles drew as white blocks with the town houses' windows: the two gabled
// blocks in cream rough plaster under their low grey cross-gabled roof with its deep eaves, dark brown soffit and
// brackets under the verges, two chimneys; white painted quoins at the corners; every window with its dark brown
// shutters, a white surround and sill, six panes and lace curtains, lit here and there at night, the ground floor's
// windows on the road side and the front under white painted crowns (pointed gables, half discs, the rosettes); the
// name in its white cartouche on the front's gable and over the road side's door, that door in its white arch, the
// round-arched timber gate on the forecourt. Before the front and the timber annex (glazed towards the terrace and the
// lake) the terrace at the floor's level on its rubble-stone base, the cellar's door and windows in it, the brown
// board railing on steel posts. The rubble basement shows where the meadow falls to the lake. Seven meshes: the
// plaster, the stone, the timber, the glass, the roofs, the trim (one vertex-coloured mesh) and the decals (one canvas
// atlas).

const H = FLUEELA_HOSPIZ;
excludeBuildings(H.exclude);
// (the player's walls on the surveyed outline, one ring round both blocks and the annex, not on OSM's outline, which
// stood up to 1.1 m off them: js/landmarks.js)
SURVEYED_FOOTPRINTS.set(H.osm, groundOutlines());

const FLOOR = H.floor, T = H.roofT;

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const PLASTER = [0.55, 0.5, 0.38], STONE = [0.28, 0.27, 0.25], TIMBER = [0.12, 0.066, 0.034];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.22, 0.22, 0.215], 0.85);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, the panes glowing at night, js/landmark-buildings.js SIMPLE_SKINS)
    M.plaster = SIMPLE_SKINS.plain(PLASTER.map((v) => v * 0.96), 0.92);
    M.stone = SIMPLE_SKINS.plain(STONE, 0.95);
    M.timber = SIMPLE_SKINS.plain(TIMBER, 0.85);
    M.glass = SIMPLE_SKINS.glow([0.1, 0.1, 0.1], 0.3, 0.2, [1.0, 0.78, 0.5], 0.3);
    return M;
  }
  const U = uv().x, V = uv().y;
  const fine = fade(8, 28);
  const glow = nightGlow();
  // Cream rough plaster: blotches of weathering, a grain fading out with distance, a splash a shade darker over the
  // ground floor's foot (uv: metres along the wall, the world's height)
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
    const base = mix(vec3(...PLASTER).mul(0.92), vec3(...PLASTER).mul(1.05), worldNoise(0.35));
    const grain = worldNoise(9).sub(0.5).mul(0.08).mul(fine);
    const foot = smoothstep(FLOOR + 0.7, FLOOR, V).mul(0.1);
    m.colorNode = base.mul(float(1).add(grain).sub(foot));
    M.plaster = m;
  }
  // Rubble stone: rows of stones of a size and a shade each (grey to brownish), light mortar between them fading out
  // with distance
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
    const row = floor(V.div(0.3)), off = hash(row.mul(7.13)).mul(0.6);
    const w = hash(row.mul(3.7)).mul(0.25).add(0.38);
    const x = U.add(off).div(w), cell = floor(x);
    const id = hash(row.mul(13.7).add(cell.mul(3.1)));
    const mu = abs(fract(x).sub(0.5)), mv = abs(fract(V.div(0.3)).sub(0.5));
    const mortar = max(smoothstep(0.4, 0.47, mu), smoothstep(0.38, 0.46, mv)).mul(fine);
    const stone = mix(mix(vec3(0.2, 0.2, 0.2), vec3(0.36, 0.33, 0.28), id), vec3(0.3, 0.3, 0.31), step(0.7, id).mul(0.5)).mul(worldNoise(1.3).mul(0.3).add(0.85));
    m.colorNode = mix(stone, vec3(0.42, 0.41, 0.38), mortar);
    M.stone = m;
  }
  // The annex's timber: vertical boards of a shade each, their joints fading out with distance
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
    const board = floor(U.div(0.14));
    const joint = smoothstep(0.4, 0.5, abs(fract(U.div(0.14)).sub(0.5))).mul(fine).mul(0.45);
    m.colorNode = mix(vec3(...TIMBER).mul(0.82), vec3(...TIMBER).mul(1.2), hash(board.mul(17.3))).mul(float(1).sub(joint));
    M.timber = m;
  }
  // The panes: dark glass, lace curtains behind most of the house's windows (none in the annex); at night a faint glow
  // behind every pane and the rooms lit here and there (uv: the pane's number and row, its fraction across and up)
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.15, metalness: 0.4 });
    const cx = floor(U), cy = floor(V), lv = fract(V);
    const glassC = mix(vec3(0.02, 0.026, 0.03), vec3(0.08, 0.09, 0.1), worldNoise(0.07));
    const curtain = step(0.22, hash(cx.mul(13.1).add(cy.mul(7.7)))).mul(step(cy, 3.5)).mul(smoothstep(0.97, 0.9, lv)).mul(0.7);
    const lace = vec3(0.34, 0.33, 0.31).mul(worldNoise(14).mul(fine).mul(0.25).add(0.85));
    m.colorNode = mix(glassC, lace, curtain);
    m.roughnessNode = mix(float(0.15), float(0.8), curtain);
    m.metalnessNode = mix(float(0.4), float(0), curtain);
    const lit = litWindow(cx, cy, 31, { share: 0.32, late: 0.08, tone: twoTones([1.0, 0.74, 0.46], [1.0, 0.86, 0.66], 0.7) });
    m.emissiveNode = lit.add(vec3(1.0, 0.8, 0.55).mul(0.04)).mul(glow.mul(1.1));
    M.glass = m;
  }
  return M;
}

// --- The decals: one canvas atlas ------------------------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 256];
export const ATLAS = {
  name: [0, 0, 1024, 160],
  rosette: [0, 164, 92, 92],
  boards: [100, 164, 184, 92]
};

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  // The name: dark serif capitals in a white cartouche with a thin grey line round it and rounded ends
  cell('name', (w, h) => {
    const r = h / 2 - 10;
    g.fillStyle = '#f1efe8'; g.strokeStyle = '#7d7b74'; g.lineWidth = 5;
    g.beginPath();
    g.moveTo(10 + r, 10); g.lineTo(w - 10 - r, 10);
    g.arc(w - 10 - r, h / 2, r, -Math.PI / 2, Math.PI / 2);
    g.lineTo(10 + r, h - 10);
    g.arc(10 + r, h / 2, r, Math.PI / 2, (3 * Math.PI) / 2);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#2a2826'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '600 92px Georgia, "Times New Roman", serif';
    g.fillText('HOTEL FLÜELA HOSPIZ', w / 2, h / 2 + 5, w - 2 * r - 30);
  });
  // A rosette: a whirl of six arms in grey on a white disc in a grey ring
  cell('rosette', (w, h) => {
    const cx = w / 2, cy = h / 2, r = w / 2 - 3;
    g.fillStyle = '#f1efe8'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#6f7176'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#6f7176';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx, cy);
      g.quadraticCurveTo(cx + Math.cos(a + 0.9) * r * 0.75, cy + Math.sin(a + 0.9) * r * 0.75, cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85);
      g.quadraticCurveTo(cx + Math.cos(a + 0.5) * r * 0.35, cy + Math.sin(a + 0.5) * r * 0.35, cx, cy);
      g.fill();
    }
  });
  // The railing's boards: dark brown, laid on the slant in a chevron, a frame round them
  cell('boards', (w, h) => {
    g.fillStyle = '#4b2b15'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2c180a'; g.lineWidth = 2;
    for (let k = -h; k < w / 2 + h; k += 11) {
      g.beginPath(); g.moveTo(k, h); g.lineTo(k + h, 0); g.stroke();
      g.beginPath(); g.moveTo(w - k, h); g.lineTo(w - k - h, 0); g.stroke();
    }
    g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
    g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  white: [0.62, 0.61, 0.58], sill: [0.5, 0.5, 0.48], shutter: [0.15, 0.072, 0.032], frame: [0.11, 0.06, 0.03], door: [0.2, 0.1, 0.045],
  doorDark: [0.12, 0.06, 0.028], soffit: [0.1, 0.055, 0.03], fascia: [0.08, 0.045, 0.024], plaster: PLASTER, cap: [0.14, 0.14, 0.145],
  pipe: [0.33, 0.33, 0.34], slab: [0.3, 0.29, 0.27], steel: [0.3, 0.3, 0.31], rail: [0.13, 0.07, 0.035], panel: [0.16, 0.09, 0.045],
  step: [0.36, 0.35, 0.33], cellar: [0.04, 0.045, 0.05], bench: [0.22, 0.12, 0.06]
};

// The house's frame as a wall's frame (u along s, n across to −t): boxes over the plan (s, t)
const PLAN = { a: at(0, 0), u: [at(1, 0)[0] - at(0, 0)[0], at(1, 0)[1] - at(0, 0)[1]], n: [at(0, -1)[0] - at(0, 0)[0], at(0, -1)[1] - at(0, 0)[1]] };
const planBox = (B, s0, s1, t0, t1, y0, y1, colour) => B.box('trim', PLAN, s0, s1, -t1, -t0, y0, y1, colour);

/** A flat piece on a wall: d0–d1 along it, y0–y1, `o` before it, into `bucket` (`colour` for the trim, else `uvs`) */
function flat(B, bucket, F, d0, d1, y0, y1, o, colour = null, uvs = undefined) {
  const P = (d, y) => { const [x, z] = onWall(F, d, o); return [x, y, z]; };
  B.quad(bucket, P(d0, y0), P(d1, y0), P(d1, y1), P(d0, y1), uvs, { colour });
}
/** A triangle on a wall (three [d, y], counter-clockwise seen from outside) */
function flatTri(B, F, pts, o, colour) {
  const P = ([d, y]) => { const [x, z] = onWall(F, d, o); return [x, y, z]; };
  B.tri('trim', P(pts[0]), P(pts[1]), P(pts[2]), undefined, { colour });
}
/** A half disc on a wall: centre (d, y), radius r, from its foot up */
function halfDisc(B, F, d, y, r, o, colour, n = 10) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI, a1 = ((i + 1) / n) * Math.PI;
    flatTri(B, F, [[d, y], [d + Math.cos(a0) * r, y + Math.sin(a0) * r], [d + Math.cos(a1) * r, y + Math.sin(a1) * r]], o, colour);
  }
}
/** A half ring on a wall (an arch's band): centre (d, y), radii r0 < r1 */
function halfRing(B, F, d, y, r0, r1, o, colour, n = 12) {
  const P = (r, a) => { const [x, z] = onWall(F, d + Math.cos(a) * r, o); return [x, y + Math.sin(a) * r, z]; };
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI, a1 = ((i + 1) / n) * Math.PI;
    B.quad('trim', P(r0, a0), P(r1, a0), P(r1, a1), P(r0, a1), undefined, { colour });
  }
}

let paneId = 0;
/** A pane into the glass: its uv the pane's number and its row, the fraction across and up */
function pane(B, F, d0, d1, y0, y1, o, row) {
  const id = paneId++;
  flat(B, 'glass', F, d0, d1, y0, y1, o, null, [[id, row], [id + 0.999, row], [id + 0.999, row + 0.999], [id, row + 0.999]]);
}

// A casement window: the white surround and sill, the dark frame, the glass in six panes, the shutters open beside it
function windowAt(B, F, d, row, { shutters = true, hw = H.rows[row].half, y0 = H.rows[row].y0, y1 = H.rows[row].y1 } = {}) {
  flat(B, 'trim', F, d - hw - 0.1, d + hw + 0.1, y0 - 0.08, y1 + 0.1, 0.008, C.white);
  flat(B, 'trim', F, d - hw, d + hw, y0, y1, 0.016, C.frame);
  pane(B, F, d - hw + 0.07, d + hw - 0.07, y0 + 0.07, y1 - 0.07, 0.022, row);
  flat(B, 'trim', F, d - 0.03, d + 0.03, y0 + 0.07, y1 - 0.07, 0.03, C.frame);
  for (const f of [0.36, 0.68]) { const y = y0 + (y1 - y0) * f; flat(B, 'trim', F, d - hw + 0.07, d + hw - 0.07, y - 0.025, y + 0.025, 0.03, C.frame); }
  B.box('trim', F, d - hw - 0.12, d + hw + 0.12, 0, 0.09, y0 - 0.13, y0 - 0.02, C.sill);
  if (!shutters) return;
  const sh = hw * 0.95;
  for (const side of [-1, 1]) {
    const a = d + side * (hw + 0.05), b = a + side * sh, [p, q] = side < 0 ? [b, a] : [a, b];
    flat(B, 'trim', F, p, q, y0, y1, 0.034, C.shutter);
    // (the shutter's rails, a shade darker)
    for (const f of [0.12, 0.88]) { const y = y0 + (y1 - y0) * f; flat(B, 'trim', F, p + 0.04, q - 0.04, y - 0.03, y + 0.03, 0.038, C.doorDark); }
  }
}

// The painted crowns over a window: a white band and a pointed gable or a half disc
function crown(B, F, d, hw, y1, kind) {
  const yb = y1 + 0.1;
  flat(B, 'trim', F, d - hw - 0.16, d + hw + 0.16, yb, yb + 0.13, 0.012, C.white);
  if (kind === 'tri') flatTri(B, F, [[d - 0.3, yb + 0.13], [d + 0.3, yb + 0.13], [d, yb + 0.85]], 0.012, C.white);
  if (kind === 'arch') halfDisc(B, F, d, yb + 0.13, hw + 0.1, 0.012, C.white);
}

// The front's three-light window on the terrace: one white surround, three frames, a cornice band over them, half
// discs over the side lights (the rosette between them is a decal)
function windowGroup(B, F, d) {
  const r = H.rows[0], L = H.group.lights;
  flat(B, 'trim', F, d + L[0][0] - 0.12, d + L[2][1] + 0.12, r.y0 - 0.08, r.y1 + 0.1, 0.008, C.white);
  for (const [a, b] of L) {
    flat(B, 'trim', F, d + a, d + b, r.y0, r.y1, 0.016, C.frame);
    pane(B, F, d + a + 0.07, d + b - 0.07, r.y0 + 0.07, r.y1 - 0.07, 0.022, 0);
    if (b - a < 1.2) { const y = r.y0 + (r.y1 - r.y0) * 0.66; flat(B, 'trim', F, d + a + 0.07, d + b - 0.07, y - 0.025, y + 0.025, 0.03, C.frame); }
  }
  B.box('trim', F, d + L[0][0] - 0.14, d + L[2][1] + 0.14, 0, 0.09, r.y0 - 0.13, r.y0 - 0.02, C.sill);
  const yb = r.y1 + 0.12;
  flat(B, 'trim', F, d + L[0][0] - 0.18, d + L[2][1] + 0.18, yb, yb + 0.13, 0.012, C.white);
  for (const [a, b] of [L[0], L[2]]) halfDisc(B, F, d + (a + b) / 2, yb + 0.13, (b - a) / 2 + 0.05, 0.012, C.white);
}

// The front's door onto the terrace: a brown leaf with a glazed upper panel between shutters, its white surround and
// pointed crown
function doorAt(B, F, d) {
  const hw = H.door.half, top = H.door.top;
  flat(B, 'trim', F, d - hw - 0.1, d + hw + 0.1, FLOOR, top + 0.1, 0.008, C.white);
  flat(B, 'trim', F, d - hw, d + hw, FLOOR, top, 0.016, C.door);
  pane(B, F, d - hw + 0.16, d + hw - 0.16, top - 1.05, top - 0.25, 0.022, 0);
  flat(B, 'trim', F, d - hw + 0.12, d + hw - 0.12, FLOOR + 0.15, top - 1.2, 0.022, C.doorDark);
  for (const side of [-1, 1]) {
    const a = d + side * (hw + 0.05), b = a + side * 0.55, [p, q] = side < 0 ? [b, a] : [a, b];
    flat(B, 'trim', F, p, q, FLOOR + 0.05, top, 0.034, C.shutter);
  }
  crown(B, F, d, hw, top, 'tri');
}

// A round-arched opening: the white arch round it, the timber leaves (boards drawn as darker strips) up into the arch
function archAt(B, F, d, hw, spring, band, boards) {
  flat(B, 'trim', F, d - hw - band, d - hw, FLOOR, spring, 0.012, C.white);
  flat(B, 'trim', F, d + hw, d + hw + band, FLOOR, spring, 0.012, C.white);
  halfRing(B, F, d, spring, hw, hw + band, 0.012, C.white);
  flat(B, 'trim', F, d - hw, d + hw, FLOOR, spring, 0.016, C.door);
  halfDisc(B, F, d, spring, hw, 0.016, C.door, 12);
  for (let s = d - hw + boards; s < d + hw - 0.05; s += boards) flat(B, 'trim', F, s - 0.015, s + 0.015, FLOOR + 0.05, spring - 0.02, 0.022, C.doorDark);
  flat(B, 'trim', F, d - 0.03, d + 0.03, FLOOR, spring + hw - 0.05, 0.024, C.doorDark);
}

// A wall: the rubble base from under the ground to the floor, the plaster up to its roof (a gable's triangle over it)
function buildWall(B, w) {
  const { F, top } = w, L = F.len;
  const P = (d, y) => { const [x, z] = onWall(F, d); return [x, y, z]; };
  B.quad('stone', P(0, H.base), P(L, H.base), P(L, FLOOR), P(0, FLOOR), [[0, H.base], [L, H.base], [L, FLOOR], [0, FLOOR]]);
  const e = top(0);
  B.quad('plaster', P(0, FLOOR), P(L, FLOOR), P(L, e), P(0, e), [[0, FLOOR], [L, FLOOR], [L, e], [0, e]]);
  if (w.gable !== undefined) B.tri('plaster', P(0, e), P(L, e), P(w.gable, top(w.gable)), [[0, e], [L, e], [w.gable, top(w.gable)]]);
}

// A wall's openings, its name and rosettes, the brackets under a gable's verges
function dressWall(B, w) {
  const F = w.F;
  for (const o of H.openings[w.id] || []) {
    const r = H.rows[o.row];
    if (o.kind === 'group') windowGroup(B, F, o.d);
    else if (o.kind === 'door') doorAt(B, F, o.d);
    else if (o.kind === 'arched') {
      archAt(B, F, o.d, H.arched.half, H.arched.spring, 0.18, 0.2);
      // the step before it, down to the forecourt
      const g = groundHeight(...onWall(F, o.d, 0.6));
      B.box('trim', F, o.d - 0.95, o.d + 0.95, 0, 0.85, Math.min(g, FLOOR - 0.1) - 0.3, FLOOR - 0.01, C.step);
    } else if (o.kind === 'gate') archAt(B, F, o.d, H.gateway.half, H.gateway.spring, 0.22, 0.24);
    else {
      windowAt(B, F, o.d, o.row);
      if (o.crown) crown(B, F, o.d, r.half, r.y1, o.crown);
    }
  }
  for (const n of H.names) if (n.wall === w.id) B.decal(F, n.d - n.w / 2, n.d + n.w / 2, 0.02, n.y0, n.y1, 'name');
  for (const r of H.rosettes) if (r.wall === w.id) B.decal(F, r.d - r.r, r.d + r.r, 0.02, r.y - r.r, r.y + r.r, 'rosette');
  if (w.gable !== undefined) {
    // (the brackets: under the verge's soffit, out to its edge)
    for (const k of [0, -1.9, 1.9, -3.8, 3.8, -5.5, 5.5]) {
      const d = w.gable + k;
      if (d < 0.4 || d > F.len - 0.4) continue;
      const y = Math.min(w.top(d - 0.08), w.top(d + 0.08)) - 0.01;
      B.box('trim', F, d - 0.08, d + 0.08, 0, H.vergeOut - 0.08, y - (k === 0 ? 0.55 : 0.4), y, C.soffit);
    }
  }
}

// The quoins: white blocks up the corners on both walls, long and short in turn, up to the eaves
function buildQuoins(B, all) {
  const near = (p, q) => Math.abs(p[0] - q[0]) < 0.01 && Math.abs(p[1] - q[1]) < 0.01;
  for (const c of H.quoins) {
    for (const w of all) {
      const isA = near(w.a, c), isB = near(w.b, c);
      if (!isA && !isB) continue;
      const L = w.F.len;
      for (let k = 0, y = FLOOR + 0.05; y + 0.36 < H.eave - T - 0.1; k++, y += 0.42) {
        const width = (k + (isA ? 0 : 1)) % 2 ? 0.34 : 0.58;
        const [d0, d1] = isA ? [0, width] : [L - width, L];
        flat(B, 'trim', w.F, d0, d1, y, y + 0.36, 0.01, C.white);
      }
    }
  }
}

// The downpipes at the corners on the forecourt and the front
function buildPipes(B, byId) {
  for (const [id, d] of [['road-south', 0.25], ['gate', 6.15], ['front', 0.3]]) {
    const F = byId[id].F;
    B.box('trim', F, d - 0.05, d + 0.05, 0.06, 0.16, FLOOR - 0.15, H.eave - 0.4, C.pipe);
  }
}

// The roofs: the planes facing up, their soffit under them, a dark fascia round their edges, a cap along the ridges
function buildRoof(B) {
  const { planes, edges } = roofPlanes();
  const W = (s, t, y) => { const [x, z] = at(s, t); return [x, y, z]; };
  for (const p of planes) {
    const pts = p.poly.map(([s, t]) => W(s, t, p.y(s, t)));
    for (let i = 1; i + 1 < pts.length; i++) {
      let tri = [pts[0], pts[i], pts[i + 1]];
      const up = (tri[1][2] - tri[0][2]) * (tri[2][0] - tri[0][0]) - (tri[1][0] - tri[0][0]) * (tri[2][2] - tri[0][2]) > 0;
      if (!up) tri = [tri[0], tri[2], tri[1]];
      B.tri('roof', tri[0], tri[1], tri[2], tri.map((q) => [q[0], q[2]]));
      const d = tri.map((q) => [q[0], q[1] - T, q[2]]);
      B.tri('trim', d[0], d[2], d[1], undefined, { colour: C.soffit });
    }
  }
  for (const [a, b, out] of edges) {
    const ya = roofAt(a[0] - out[0] * 0.01, a[1] - out[1] * 0.01) ?? H.eave, yb = roofAt(b[0] - out[0] * 0.01, b[1] - out[1] * 0.01) ?? H.eave;
    const q = [W(...a, ya - T - 0.07), W(...b, yb - T - 0.07), W(...b, yb + 0.04), W(...a, ya + 0.04)];
    const dir = [at(out[0], out[1])[0] - at(0, 0)[0], 0, at(out[0], out[1])[1] - at(0, 0)[1]];
    faced(B, q, dir, C.fascia);
  }
  // the ridges' caps
  const n = H.north, so = H.south;
  const RN = wallFrame(at(n.ridge, -n.t0 - 1.0), at(n.ridge, n.t1 + H.vergeOut));
  B.box('trim', RN, 0, RN.len, -0.13, 0.13, H.ridge - 0.06, H.ridge + 0.08, C.cap);
  const RS = wallFrame(at(n.ridge, so.ridge), at(so.s1 + H.vergeOut, so.ridge));
  B.box('trim', RS, 0, RS.len, -0.13, 0.13, H.ridge - 0.06, H.ridge + 0.08, C.cap);
}

/** A quad into the trim turned to face `dir` (its corners round it either way) */
function faced(B, q, dir, colour) {
  const [a, b, , d] = q;
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const along = n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] >= 0;
  B.quad('trim', ...(along ? q : [q[0], q[3], q[2], q[1]]), undefined, { colour });
}

// The chimneys: plaster, a dark cap, from under the roof to a metre over the ridge's line there
function buildChimneys(B) {
  for (const [s, t] of H.chimneys) {
    const ys = [[-0.35, -0.35], [0.35, -0.35], [0.35, 0.35], [-0.35, 0.35]].map(([ds, dt]) => roofAt(s + ds, t + dt) ?? H.eave);
    const lo = Math.min(...ys) - 0.4, hi = Math.max(...ys) + 1.0;
    planBox(B, s - 0.35, s + 0.35, t - 0.35, t + 0.35, lo, hi, C.plaster);
    planBox(B, s - 0.45, s + 0.45, t - 0.45, t + 0.45, hi, hi + 0.12, C.cap);
  }
}

// The annex: the rubble base, timber walls with their glazing (dark posts, sill and head), the flat roof with its
// fascia
function buildAnnex(B) {
  const A = H.annex, [g0, g1] = A.glass;
  for (const w of annexWalls()) {
    const F = w.F, L = F.len;
    const P = (d, y) => { const [x, z] = onWall(F, d); return [x, y, z]; };
    B.quad('stone', P(0, H.base), P(L, H.base), P(L, FLOOR), P(0, FLOOR), [[0, H.base], [L, H.base], [L, FLOOR], [0, FLOOR]]);
    const wood = (d0, d1, y0, y1) => B.quad('timber', P(d0, y0), P(d1, y0), P(d1, y1), P(d0, y1), [[d0, y0], [d1, y0], [d1, y1], [d0, y1]]);
    wood(0, L, FLOOR, w.glass.length ? g0 : A.top);
    if (!w.glass.length) continue;
    wood(0, L, g1, A.top);
    let d = 0;
    for (const [a, b] of w.glass) {
      if (a > d) wood(d, a, g0, g1);
      pane(B, F, a, b, g0, g1, 0, 4);
      const n = Math.max(1, Math.round((b - a) / 0.9));
      for (let j = 0; j <= n; j++) { const s = a + ((b - a) * j) / n; B.box('trim', F, Math.max(a, s - 0.05), Math.min(b, s + 0.05), 0, 0.06, g0, g1, C.frame); }
      B.box('trim', F, a, b, 0, 0.06, g1 - 0.05, g1, C.frame);
      B.box('trim', F, a - 0.05, b + 0.05, 0, 0.1, g0 - 0.06, g0, C.frame);
      d = b;
    }
    if (L > d) wood(d, L, g0, g1);
    B.box('trim', F, -0.12, L + 0.12, 0, 0.12, A.top - 0.35, A.top + 0.06, C.fascia);
  }
  flatRoof(B, [[A.s0, A.t0], [A.s1, A.t0], [A.s1, A.t1], [A.s0, A.t1]].map((p) => at(...p)), A.top);
}

/** A thin oriented box collider in a wall's frame (s along it, o out of it), at world heights */
function collider(F, s0, s1, o0, o1, y0, y1) {
  const [cx, cz] = onWall(F, (s0 + s1) / 2, (o0 + o1) / 2), hx = (s1 - s0) / 2, hz = (o1 - o0) / 2;
  const cs = F.u[0], sn = -F.u[1]; // (the box's long axis in the world: (cs, −sn), js/buildings.js)
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}

/** The lowest ground along a stretch of a frame (d0–d1, o out of it) */
function lowAlong(F, d0, d1, o = 0) {
  let lo = Infinity;
  for (let d = d0; d <= d1 + 0.01; d += Math.max(0.5, (d1 - d0) / 16)) lo = Math.min(lo, groundHeight(...onWall(F, Math.min(d, d1), o)));
  return lo;
}

// The terrace: the deck at the floor's level, its rubble base down into the meadow with the cellar's door and windows,
// the board railing on steel posts round its front and its lake end. Returns the railing's colliders
function buildTerrace(B) {
  const D = H.deck, so = H.south, A = H.annex, top = FLOOR, rh = H.railHeight;
  planBox(B, so.s1, D.s1, D.t0, D.t1, top - 0.2, top, C.slab);
  planBox(B, D.s0, so.s1, D.t0, 0, top - 0.2, top, C.slab);
  // the base's walls, facing out
  const faces = [[[D.s1, D.t0], [D.s1, D.t1]], [[D.s0, D.t0], [D.s1, D.t0]], [[D.s0, A.t0], [D.s0, D.t0]], [[D.s1, D.t1], [so.s1, D.t1]]];
  for (const [p, q] of faces) {
    const F = wallFrame(at(...p), at(...q)), L = F.len, lo = lowAlong(F, 0, L, 0.3) - 0.5;
    const P = (d, y) => { const [x, z] = onWall(F, d); return [x, y, z]; };
    B.quad('stone', P(0, lo), P(L, lo), P(L, top - 0.2), P(0, top - 0.2), [[0, lo], [L, lo], [L, top - 0.2], [0, top - 0.2]]);
  }
  // the cellar's door and windows in the base's front, where the meadow lies low enough before them
  const Fr = wallFrame(at(D.s1, D.t0), at(D.s1, D.t1));
  for (const c of H.cellar) {
    const d = c.t - D.t0, g = groundHeight(...onWall(Fr, d, 0.5));
    if (c.kind === 'door') {
      const y1 = Math.min(g + 2.0, top - 0.45);
      if (y1 - g < 1.6) continue;
      flat(B, 'trim', Fr, d - 0.6, d + 0.6, g - 0.1, y1 + 0.12, 0.01, C.sill);
      flat(B, 'trim', Fr, d - 0.47, d + 0.47, g - 0.1, y1, 0.02, C.door);
      for (let s = d - 0.35; s < d + 0.4; s += 0.235) flat(B, 'trim', Fr, s - 0.012, s + 0.012, g, y1 - 0.05, 0.026, C.doorDark);
    } else {
      const y1 = top - 0.5, y0 = y1 - 0.55;
      if (y0 < g + 0.35) continue;
      windowAt(B, Fr, d, 0, { hw: 0.35, y0, y1 });
    }
  }
  // the railing: posts every ≤ 2 m, a board panel between each two (the boards a decal on either face), a handrail
  const colliders = [];
  for (const [a, b] of railRuns()) {
    const R = wallFrame(a, b), Rb = wallFrame(b, a), L = R.len, n = Math.max(1, Math.ceil(L / 2.0));
    for (let j = 0; j < n; j++) {
      const s0 = (j * L) / n + 0.04, s1 = ((j + 1) * L) / n - 0.04, y0 = top + 0.1, y1 = top + rh - 0.1;
      B.box('trim', R, s0, s1, -0.02, 0.02, y0, y1, C.panel);
      B.decal(R, s0, s1, 0.025, y0, y1, 'boards');
      B.decal(Rb, L - s1, L - s0, 0.025, y0, y1, 'boards');
    }
    for (let j = 0; j <= n; j++) { const s = (j * L) / n; B.box('trim', R, s - 0.035, s + 0.035, -0.035, 0.035, top - 0.05, top + rh + 0.03, C.steel); }
    B.box('trim', R, -0.04, L + 0.04, -0.05, 0.05, top + rh - 0.1, top + rh - 0.02, C.rail);
    colliders.push(collider(R, 0, L, -0.12, 0.12, lowAlong(R, 0, L) - 0.2, top + rh + 0.1));
  }
  // (the deck for whoever walks onto it: js/terrain.js surfaceHeight)
  addLevelArea(deckRing().flat(), top);
  return colliders;
}

// The bench by the road side's door
function buildBench(B, F) {
  const [d0, d1] = H.bench;
  B.box('trim', F, d0, d1, 0.12, 0.52, FLOOR + 0.4, FLOOR + 0.46, C.bench);
  B.box('trim', F, d0, d1, 0.04, 0.09, FLOOR + 0.5, FLOOR + 0.88, C.bench);
  for (const d of [d0 + 0.12, d1 - 0.12]) B.box('trim', F, d - 0.04, d + 0.04, 0.2, 0.45, FLOOR, FLOOR + 0.4, C.doorDark);
}

/**
 * Builds the Passhotel Flüela Hospiz into `scene`. Returns { group, colliders }: the terrace's railing (the walls are
 * the surveyed outline's, js/buildings.js), at world heights.
 */
export function buildFlueelaHospiz(scene) {
  const root = new THREE.Group();
  root.name = 'Flüela Hospiz';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, name: 'Flüela Hospiz' }), M = materials();
  paneId = 0;
  const all = walls(), byId = Object.fromEntries(all.map((w) => [w.id, w]));
  for (const w of all) buildWall(B, w);
  for (const w of all) dressWall(B, w);
  buildQuoins(B, all);
  buildPipes(B, byId);
  buildRoof(B);
  buildChimneys(B);
  buildAnnex(B);
  const colliders = buildTerrace(B);
  buildBench(B, byId['road-south'].F);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('flueela-hospiz', { group: root, colliders });
}

export { toLocal };
