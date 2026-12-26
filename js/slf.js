import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, floor, fract, hash, mix, positionWorld, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, worldNoise } from './building-kit.js';
import { EAST, EAVES, END_SLOT, FRONT, SLF, faceOf, freeStanding, gridPosts, groundOutlines, onWall, outwardRing, pairedWindows, wallFrame, wallRows } from './slf-data.js';

export { SLF };

// The WSL Institute for Snow and Avalanche Research SLF rebuilt by hand (js/slf-data.js), standing in for its three
// swissBUILDINGS3D volumes, which the streamed tiles drew as white blocks with the town houses' windows: the street wing
// on the Flüelastrasse, its east half with ribbon windows over dark blue photovoltaic bands, its west half with pairs of
// windows between the same bands, both under a larch soffit, their ends in silver-grey sheet with a glazed slot; the
// glazed joint between the halves; the entrance under a canopy of glass and steel with the grey pylon carrying the
// institute's name and the sign beside it, three flags before the east end; the new east wing with its silver posts and
// rails, windows and photovoltaic bands, the garage door and the door under its small canopy towards the service road,
// its glazed link and annex; the west wing and the north block in the same sheet with ribbons of windows (no photograph:
// guessed). The faces are bands of quads at world heights (the sheet, the panels, the glass, each a material drawing its
// own pattern from its uv: metres along the wall, metres up or down the band). Six meshes: the sheet, the panels, the
// glass, the roofs, the trim (one vertex-coloured mesh) and the signs and flags (one canvas atlas).

excludeBuildings(SLF.exclude);
// (the player's walls on the surveyed volumes, not on OpenStreetMap's outlines: js/landmarks.js; the north block, which
// OSM leaves out, with the west wing's)
for (const [osm, rings] of groundOutlines()) SURVEYED_FOOTPRINTS.set(osm, rings);

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const SHEET = [0.36, 0.37, 0.38], PV = [0.012, 0.016, 0.034];
const PANE = 1.5; // the glass' frames: one every PANE of u
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.27, 0.27, 0.26], 0.9);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, the glass lit from dusk on, js/landmark-buildings.js SIMPLE_SKINS)
    M.sheet = SIMPLE_SKINS.plain(SHEET, 0.6, 0.3);
    M.pv = SIMPLE_SKINS.plain([0.02, 0.026, 0.05], 0.25, 0.4);
    M.glass = SIMPLE_SKINS.glow([0.05, 0.065, 0.08], 0.12, 0.6, [1.0, 0.86, 0.66], 0.35);
    return M;
  }
  const U = uv().x, V = uv().y;
  const near = fade(25, 90), fine = fade(8, 28);
  const glow = nightGlow();
  // The silver-grey sheet: standing seams every 20 cm (gone by 28 m), a little unevenness in its tone
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0.35 });
    const seam = smoothstep(0.42, 0.49, abs(fract(U.div(0.2)).sub(0.5))).mul(fine);
    m.colorNode = mix(vec3(...SHEET).mul(0.92), vec3(...SHEET).mul(1.06), worldNoise(0.15)).mul(float(1).sub(seam.mul(0.2)));
    M.sheet = m;
  }
  // The photovoltaic panels: a uniform dark blue-black, a thin silver joint every metre, the cells' fine grid near by
  // (both faded with distance); matte enough not to throw the sky back in patches
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.38, metalness: 0.15 });
    const edge = smoothstep(0.488, 0.496, abs(fract(U).sub(0.5))).mul(near);
    const cu = abs(fract(U.div(0.156)).sub(0.5)), cv = abs(fract(V.div(0.156)).sub(0.5));
    const cell = smoothstep(0.455, 0.485, cu.max(cv)).mul(fine);
    let c = mix(vec3(...PV), vec3(0.05, 0.06, 0.085), cell.mul(0.5));
    c = mix(c, vec3(0.26, 0.27, 0.29), edge.mul(0.8));
    m.colorNode = c;
    M.pv = m;
  }
  // The windows: one calm ribbon per floor, u along the band (a light frame every PANE), v down from the band's head
  // (the transom over the top lights); a pale beige blind drawn now and then; offices: a warm light behind the panes in
  // the evening, most of them lit, few towards midnight
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.12, metalness: 0.3 });
    const post = smoothstep(0.474, 0.486, abs(fract(U.div(PANE)).sub(0.5)));
    const transom = smoothstep(0.035, 0.02, abs(V.sub(0.55))).mul(near);
    const frame = post.max(transom);
    const head = positionWorld.y.add(V); // (the band's head: one cell per band and pane)
    const cx = floor(U.div(PANE)), cy = floor(head.mul(0.5));
    const id = hash(cx.mul(13.1).add(cy.mul(7.3)));
    const blind = step(0.9, id).mul(step(V, hash(id.mul(91.7)).mul(0.8).add(0.4))).mul(near);
    let c = mix(vec3(0.03, 0.038, 0.048), vec3(0.5, 0.45, 0.36), blind);
    c = mix(c, vec3(0.3, 0.31, 0.32), frame);
    m.colorNode = c;
    const shiny = float(1).sub(frame).mul(float(1).sub(blind));
    m.roughnessNode = mix(float(0.5), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.3);
    const lit = litWindow(cx, cy, 23, { share: 0.6, late: 0.08, tone: twoTones([1.0, 0.86, 0.66], [1.0, 0.92, 0.8], 0.6) });
    m.emissiveNode = lit.add(vec3(0.12, 0.095, 0.065)).mul(float(1).sub(frame)).mul(mix(float(1), float(0.6), blind)).mul(glow);
    M.glass = m;
  }
  return M;
}

// --- The signs and the flags: one canvas atlas ---------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  pylon: [0, 0, 80, 512],
  logo: [88, 0, 256, 256],
  wsl: [88, 264, 256, 158],
  garage: [352, 0, 256, 173],
  flagCh: [616, 0, 96, 348],
  flagWsl: [720, 0, 96, 348],
  flagSlf: [824, 0, 96, 348]
};
const BLUE = '#2a7fd4';

// A snowflake: six arms, each with two pairs of branches (not the institute's logo, a plain star)
function snowflake(g, x, y, r, width) {
  g.save();
  g.translate(x, y);
  g.strokeStyle = BLUE; g.lineWidth = width; g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r);
    for (const [at, l] of [[0.55, 0.3], [0.8, 0.2]]) {
      g.moveTo(0, -r * at); g.lineTo(-r * l * 0.8, -r * (at + l * 0.6));
      g.moveTo(0, -r * at); g.lineTo(r * l * 0.8, -r * (at + l * 0.6));
    }
    g.stroke();
    g.rotate(Math.PI / 3);
  }
  g.restore();
}

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // the pylon: the name in two lines up its face
  cell('pylon', (w, h) => {
    g.fillStyle = '#8796a6'; g.fillRect(0, 0, w, h);
    g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2);
    g.fillStyle = '#16191c'; g.font = '500 25px Helvetica, Arial, sans-serif';
    g.fillText('WSL-Institut für Schnee-', 0, -15, h - 36);
    g.fillText('und Lawinenforschung SLF', 0, 16, h - 36);
  });
  // the sign: a blue snowflake and the letters on white
  cell('logo', (w, h) => {
    g.fillStyle = '#eef1f3'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#9aa3ab'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    snowflake(g, w / 2, h * 0.43, 78, 12);
    g.fillStyle = '#111'; g.font = 'bold 40px Helvetica, Arial, sans-serif';
    g.fillText('SLF', w * 0.7, h * 0.86);
  });
  // the board under it
  cell('wsl', (w, h) => {
    g.fillStyle = '#5e6b77'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.font = 'bold 40px Helvetica, Arial, sans-serif'; g.fillText('WSL', w / 2, 40);
    g.font = '17px Helvetica, Arial, sans-serif';
    g.fillText('Eidg. Forschungsanstalt für Wald,', w / 2, 90, w - 16);
    g.fillText('Schnee und Landschaft WSL', w / 2, 116, w - 16);
  });
  // the garage door: a sectional door in light grey, a row of panes, the door for walkers in it
  cell('garage', (w, h) => {
    g.fillStyle = '#c2c6c9'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#9aa0a5';
    for (let y = 24; y < h; y += 25) g.fillRect(0, y, w, 2);
    g.fillStyle = '#2b3842';
    for (let i = 0; i < 6; i++) g.fillRect(10 + i * 40, 78, 34, 20);
    g.strokeStyle = '#8a9095'; g.lineWidth = 3; g.strokeRect(112, 104, 34, h - 106);
    g.strokeStyle = '#6f767c'; g.lineWidth = 6; g.strokeRect(0, 0, w, h);
  });
  // the flags: the Swiss, the WSL's, the institute's
  cell('flagCh', (w, h) => {
    g.fillStyle = '#d52b1e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.fillRect(w / 2 - 9, 40, 18, 62); g.fillRect(w / 2 - 31, 62, 62, 18);
  });
  cell('flagWsl', (w, h) => {
    g.fillStyle = '#0b6f7a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.font = 'bold 30px Helvetica, Arial, sans-serif'; g.fillText('WSL', w / 2, 60, w - 10);
  });
  cell('flagSlf', (w, h) => {
    g.fillStyle = '#f4f6f7'; g.fillRect(0, 0, w, h);
    snowflake(g, w / 2, 70, 34, 6);
    g.fillStyle = '#111'; g.font = 'bold 26px Helvetica, Arial, sans-serif'; g.fillText('SLF', w / 2, 132, w - 10);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  larch: [0.3, 0.16, 0.07], rafter: [0.2, 0.1, 0.045], fascia: [0.4, 0.41, 0.42], post: [0.44, 0.45, 0.46], steel: [0.2, 0.21, 0.22],
  frame: [0.035, 0.037, 0.04], pylon: [0.28, 0.32, 0.37], white: [0.7, 0.71, 0.72], pole: [0.62, 0.63, 0.64]
};

/** The highest ground along a wall (half a metre before it), and a quarter of a metre over it */
function groundAlong(F) {
  let hi = -Infinity;
  for (let s = 0; s <= F.len + 0.01; s += Math.max(0.5, F.len / Math.ceil(F.len / 2))) hi = Math.max(hi, groundHeight(...onWall(F, s, 0.5)));
  return hi + 0.25;
}
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
/** Is F the wall a → b of a part's outward ring? */
const isFace = (F, W) => near(F.a, W.a) && near(onWall(F, F.len), W.b);

/** A piece of a band: k its material, s0–s1 along the wall from y0 to y1; the glass' frames every `pitch` m from `from` */
function piece(B, F, k, s0, s1, y0, y1, pitch = PANE, from = 0) {
  if (s1 - s0 < 0.02 || y1 - y0 < 0.02) return;
  const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  const uvs = k === 'glass'
    ? [[(s0 - from) * PANE / pitch, y1 - y0], [(s1 - from) * PANE / pitch, y1 - y0], [(s1 - from) * PANE / pitch, 0], [(s0 - from) * PANE / pitch, 0]]
    : [[s0, y0], [s1, y0], [s1, y1], [s0, y1]];
  B.quad(k, P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), uvs);
}

/** Pieces [{ s0, s1, k, pitch, from }] covering 0–len, with `k` over s0–s1 (the rest kept) */
function override(pieces, s0, s1, k, pitch, from) {
  const out = [];
  for (const p of pieces) {
    if (p.s1 <= s0 || p.s0 >= s1) { out.push(p); continue; }
    if (p.s0 < s0) out.push({ ...p, s1: s0 });
    out.push({ s0: Math.max(p.s0, s0), s1: Math.min(p.s1, s1), k, pitch, from });
    if (p.s1 > s1) out.push({ ...p, s0: s1 });
  }
  return out;
}

// A wall of a volume: its rows (js/slf-data.js wallRows), each cut into pieces: the punched windows, the end walls'
// slot, the east wing's garage, closed bays and door, the street entrance's doors
function buildWall(B, p, F, style) {
  const top = p.top, hi = groundAlong(F);
  const posts = p.posts ? gridPosts(F.len) : null;
  const east = isFace(F, EAST), front = isFace(F, FRONT);
  const rows = wallRows(style, SLF.base, top, hi);
  for (const row of rows) {
    const k = row.k === 'win' || row.k === 'strip' ? 'sheet' : row.k;
    let pieces = [{ s0: 0, s1: F.len, k, pitch: posts ? posts.bay / 2 : PANE, from: 0 }];
    if (row.k === 'win') for (const w of pairedWindows(F.len)) pieces = override(pieces, w.s0, w.s1, 'glass', (w.s1 - w.s0) / 2, w.s0);
    if (row.k === 'strip' && F.len >= END_SLOT.minLen) pieces = override(pieces, F.len / 2 - END_SLOT.half, F.len / 2 + END_SLOT.half, 'glass', END_SLOT.half, F.len / 2 - END_SLOT.half);
    if (east) {
      const inside = (y0, y1) => row.y0 >= y0 - 0.01 && row.y1 <= y1 + 0.01;
      for (const c of EAST.closed) if (inside(c.y0, c.y1)) pieces = override(pieces, c.s0, c.s1, 'sheet');
      if (inside(-99, EAST.garage.y1)) pieces = override(pieces, EAST.garage.s0, EAST.garage.s1, 'sheet');
      const D = EAST.door;
      if (inside(-99, D.y1)) pieces = override(pieces, D.s0, D.s1, 'glass', (D.s1 - D.s0) / 2, D.s0);
    }
    // (the entrance's doors glazed down to the ground)
    if (front && row.y1 <= FRONT.canopy.y0 + 0.01) pieces = override(pieces, FRONT.doors.s0, FRONT.doors.s1, 'glass', (FRONT.doors.s1 - FRONT.doors.s0) / 2, FRONT.doors.s0);
    for (const q of pieces) piece(B, F, q.k, q.s0, q.s1, row.y0, row.y1, q.pitch, q.from);
  }
  if (posts) buildPosts(B, F, rows, posts, east, top);
  if (p.eaves && Math.abs(F.n[1]) > 0.7) buildEaves(B, F, top);
}

// The east wing's silver posts and rails, the coping over the parapet
function buildPosts(B, F, rows, posts, east, top) {
  const glass = rows.filter((r) => r.k === 'glass' || r.k === 'pv');
  if (!glass.length) return;
  const y0 = glass[0].y0, y1 = glass[glass.length - 1].y1;
  const G = EAST.garage;
  for (const s of posts.at) {
    const s0 = Math.max(0, s - 0.16), s1 = Math.min(F.len, s + 0.16);
    const from = east && s1 > G.s0 - 0.1 && s0 < G.s1 + 0.1 ? G.y1 : y0;
    B.box('trim', F, s0, s1, 0, 0.14, from, y1, C.post);
  }
  for (const y of new Set(glass.flatMap((r) => [r.y0, r.y1]))) {
    const spans = east && y < G.y1 ? [[0, G.s0], [G.s1, F.len]] : [[0, F.len]];
    for (const [s0, s1] of spans) B.box('trim', F, s0, s1, 0, 0.1, y - 0.05, y + 0.05, C.post);
  }
  B.box('trim', F, -0.02, F.len + 0.02, 0, 0.12, y1, top + 0.05, C.post, { top: 'roof' });
}

// The soffit over the street wing's long faces: larch boards on rafters, the grey fascia, the roof over the overhang
function buildEaves(B, F, top) {
  const E = EAVES, y = top - E.depth;
  B.box('trim', F, 0, F.len, 0, E.out, y, top - 0.06, C.larch, { top: 'roof' });
  B.box('trim', F, 0, F.len, E.out, E.out + 0.12, y - 0.06, top + 0.02, C.fascia, { top: 'roof' });
  const n = Math.max(1, Math.round(F.len / E.rafter));
  for (let i = 0; i <= n; i++) {
    const s = Math.min(F.len - 0.08, Math.max(0.08, (i * F.len) / n));
    B.box('trim', F, s - 0.07, s + 0.07, 0, E.out - 0.02, y - 0.2, y, C.rafter);
  }
}

// A volume: its walls, its roof
function buildPart(B, p) {
  const ring = outwardRing(p.ring);
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    if (F.len < 0.05) continue;
    buildWall(B, p, F, faceOf(p, F));
  }
  flatRoof(B, ring, p.top);
}

// The entrance on the street: the canopy on two posts, the doors' frames, the pylon and the sign, the flags
function buildFront(B) {
  const F = wallFrame(FRONT.a, FRONT.b), K = FRONT.canopy;
  const gy = (s, o) => groundHeight(...onWall(F, s, o));
  B.box('trim', F, K.s0, K.s1, 0, K.out, K.y0, K.y1, C.steel, { top: 'roof' });
  for (const s of [K.s0 + 0.15, K.s1 - 0.15]) B.box('trim', F, s - 0.06, s + 0.06, K.out - 0.21, K.out - 0.09, gy(s, K.out) - 0.3, K.y0, C.steel);
  const D = FRONT.doors, dy = gy((D.s0 + D.s1) / 2, 0.5);
  for (const s of [D.s0, (D.s0 + D.s1) / 2, D.s1]) B.box('trim', F, s - 0.05, s + 0.05, 0, 0.08, dy - 0.2, dy + 2.4, C.frame);
  B.box('trim', F, D.s0 - 0.05, D.s1 + 0.05, 0, 0.08, dy + 2.4, dy + 2.5, C.frame);

  // the pylon: its two faces east and west, across the street face
  const P = FRONT.pylon, py = gy(P.s, P.out);
  const across = (s, o0, o1) => wallFrame(onWall(F, s, o0), onWall(F, s, o1));
  const PE = across(P.s + P.t / 2, P.out + P.w / 2, P.out - P.w / 2), PW = across(P.s - P.t / 2, P.out - P.w / 2, P.out + P.w / 2);
  B.box('trim', PE, 0, P.w, -P.t, 0, py - 0.3, py + P.h, C.pylon, { top: 'roof' });
  for (const Q of [PE, PW]) B.decal(Q, 0.03, P.w - 0.03, 0.01, py + 0.3, py + P.h - 0.2, 'pylon');
  // the sign on its frame: two posts, the white box with the snowflake, the board under it
  const S = FRONT.sign, sy = gy(S.s, S.out);
  const SE = across(S.s + 0.11, S.out + S.w / 2, S.out - S.w / 2), SW = across(S.s - 0.11, S.out - S.w / 2, S.out + S.w / 2);
  for (const o of [S.w / 2 - S.posts / 2, S.w / 2 + S.posts / 2]) B.box('trim', SE, o - 0.05, o + 0.05, -0.17, -0.05, sy - 0.3, sy + S.y1, C.pylon);
  B.box('trim', SE, 0, S.w, -0.22, 0, sy + S.y0, sy + S.y1, C.white, { top: 'roof' });
  B.box('trim', SE, 0.05, S.w - 0.05, -0.14, -0.08, sy + S.panel[0], sy + S.panel[1], C.pylon);
  for (const Q of [SE, SW]) {
    B.decal(Q, 0.03, S.w - 0.03, 0.01, sy + S.y0 + 0.03, sy + S.y1 - 0.03, 'logo');
    B.decal(Q, 0.05, S.w - 0.05, -0.07, sy + S.panel[0], sy + S.panel[1], 'wsl');
  }

  // the flags: white poles, a banner hanging from an arm at the top of each, facing the street
  const G = FRONT.flags;
  G.s.forEach((s, i) => {
    const y0 = gy(s, G.out), top = y0 + G.h;
    B.box('trim', F, s - 0.06, s + 0.06, G.out - 0.06, G.out + 0.06, y0 - 0.3, top, C.pole, { top: 'roof' });
    B.box('trim', F, s, s + G.w + 0.1, G.out - 0.03, G.out + 0.03, top - 0.2, top - 0.14, C.pole);
    const [x0, z0] = onWall(F, s + 0.08, G.out), [x1, z1] = onWall(F, s + 0.08 + G.w, G.out);
    const front = wallFrame([x0, z0], [x1, z1]), back = wallFrame([x1, z1], [x0, z0]);
    B.decal(front, 0, G.w, 0.01, top - 0.2 - G.len, top - 0.2, G.keys[i], { fly: 1, hang: true });
    B.decal(back, 0, G.w, 0.01, top - 0.2 - G.len, top - 0.2, G.keys[i], { fly: -1, hang: true });
  });
}

// The east wing towards the service road: the garage door, the door's frame and its canopy
function buildEast(B) {
  const F = wallFrame(EAST.a, EAST.b), G = EAST.garage, D = EAST.door, K = EAST.canopy;
  const gy = groundHeight(...onWall(F, (G.s0 + G.s1) / 2, 0.5));
  B.decal(F, G.s0, G.s1, 0.03, gy - 0.05, G.y1, 'garage');
  B.box('trim', F, G.s0 - 0.12, G.s1 + 0.12, 0, 0.16, G.y1, G.y1 + 0.12, C.post);
  for (const s of [G.s0 - 0.06, G.s1 + 0.06]) B.box('trim', F, s - 0.06, s + 0.06, 0, 0.16, gy - 0.3, G.y1, C.post);
  const dy = groundHeight(...onWall(F, (D.s0 + D.s1) / 2, 0.5));
  for (const s of [D.s0, (D.s0 + D.s1) / 2, D.s1]) B.box('trim', F, s - 0.05, s + 0.05, 0, 0.1, dy - 0.2, D.y1, C.post);
  B.box('trim', F, D.s0, D.s1, 0, 0.1, dy + 2.3, dy + 2.4, C.post);
  B.box('trim', F, K.s0, K.s1, 0, K.out, K.y0, K.y1, C.fascia, { top: 'roof' });
}

/**
 * Builds the SLF into `scene`. Returns { group, colliders }: what stands free before its walls (the canopy's posts, the
 * pylon, the sign, the flagpoles) at world heights (baseY set, so liftColliders leaves them be); the walls are
 * js/buildings.js', on the surveyed outlines.
 */
export function buildSlf(scene) {
  const root = new THREE.Group();
  root.name = 'SLF';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, name: 'SLF' }), M = materials();
  for (const p of SLF.parts) buildPart(B, p);
  buildFront(B);
  buildEast(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);

  const colliders = [];
  for (const { a, b, half, h, top } of freeStanding()) {
    const F = wallFrame(a, b), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, hx = F.len / 2, hz = half;
    const y0 = Math.min(groundHeight(...a), groundHeight(...b)) - 0.2, y1 = top ?? y0 + 0.2 + h;
    const cs = F.u[0], sn = -F.u[1]; // (the box's long axis in the world: (cs, −sn), js/buildings.js)
    const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
    colliders.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } });
  }
  return settled('slf', { group: root, colliders });
}
