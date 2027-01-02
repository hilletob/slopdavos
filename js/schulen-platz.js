import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, attribute, float, floor, fract, hash, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { addLevelArea, groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { SCHULEN, deckRing, groundOutlines, onWall, outwardRing, partById, timberFrames, wallFrame, windowsFrom } from './schulen-platz-data.js';

export { SCHULEN };

// The school centre of Davos Platz by hand (js/schulen-platz-data.js), standing in for its swissBUILDINGS3D volumes: the
// Oberstufenschulhaus in brown exposed-aggregate concrete with ribbon windows and a clerestory over its middle, the
// Primarschule in grey-brown concrete with window bands, every other bay closed by brown louvres, and between them the
// middle house of 2024 in green-stained timber with the roofs over the ways beside it. Seven meshes for all of it: three
// walls (one per school, the old ones' windows drawn by the wall's material from its uv: metres along the wall from its
// middle, metres up the floors' grid; the middle house's boarding), the roofs, the glass, the trim (one vertex-coloured
// mesh) and the decals (one canvas atlas). At night a school is mostly dark: a window lit here and there.

excludeBuildings(SCHULEN.excludes);
// (the player's walls on the surveyed volumes, not on OSM's outlines: js/landmarks.js; under the northern roof one walks through)
for (const s of SCHULEN.schools) SURVEYED_FOOTPRINTS.set(s.osm, groundOutlines(s.osm));
// (its posts alone: with no outline at all the whole footprint would count as a house's inside, js/buildings.js)
for (const c of SCHULEN.canopies) if (c.osm) SURVEYED_FOOTPRINTS.set(c.osm, c.posts.map(([x, z]) => [[-0.2, -0.2], [0.2, -0.2], [0.2, 0.2], [-0.2, 0.2]].map(([dx, dz]) => [x + dx, z + dz])));
// (the middle house's deck towards the playground)
addLevelArea(deckRing().flat(), SCHULEN.timber.deck.y);

// The windows of each school's wall (m): the bay along the wall, the window's foot and head over its floor's foot, its
// half width (punched windows) or the band's (ribbons)
const SKIN = {
  oss: { storey: 3.6, bay: 1.3, lo: 0.95, hi: 2.55, half: 0.66, mean: [0.24, 0.2, 0.165] },
  prim: { storey: 3.45, bay: 1.45, lo: 0.85, hi: 2.7, half: 0.73, mean: [0.21, 0.185, 0.155] }
};
// v of a wall: metres up the floors' grid, a floor's top at every multiple of the storey (the part's `line` at 40 of
// them); closed walls carry v − CLOSED
const up = (k) => 40 * SKIN[k].storey;
const closed = (k) => 300 * SKIN[k].storey;

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const GLOW_TONE = twoTones([1.0, 0.86, 0.66], [0.86, 0.92, 1.0], 0.55);
const GLASS = [0.03, 0.04, 0.045];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.27, 0.26, 0.24], 0.95);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a faint band per floor at night, js/landmark-buildings.js SIMPLE_SKINS)
    for (const k of Object.keys(SKIN)) {
      const S = SKIN[k];
      M[k] = SIMPLE_SKINS.windowed(S.mean, S.storey, S.lo / S.storey, S.hi / S.storey, 0.9, 0.1, { bay: S.bay, half: S.half });
    }
    M.mid = SIMPLE_SKINS.plain([1, 1, 1], 0.85, 0, { vertexColors: true });
    M.glass = SIMPLE_SKINS.glow([0.08, 0.1, 0.11], 0.15, 0.6, [1.0, 0.86, 0.66], 0.3);
    return M;
  }
  const U = uv().x, V = uv().y;
  const near = fade(60, 220), fine = fade(10, 30);
  const glow = nightGlow();
  // the panes' glass and the lights behind (a school: few lit, fewer towards midnight); a blind drawn in some
  const glassOf = (bay, storey, half, seed) => {
    const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(half.mul(13.1)).add(seed));
    const tone = mix(vec3(0.02, 0.026, 0.03), vec3(0.07, 0.085, 0.095), worldNoise(0.07));
    const lit = litWindow(bay, storey.add(half.mul(3.3)), seed, { share: 0.07, late: 0.02, tone: GLOW_TONE });
    return { id, tone, lit };
  };
  // The Oberstufenschulhaus: brown exposed-aggregate concrete, a ribbon window per floor with a dark post every bay
  {
    const S = SKIN.oss, m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: S.bay, storey: S.storey, closed: closed('oss'), winHalf: S.half });
    const band = rect(S.half, S.lo, S.hi).mul(open);
    const post = smoothstep(S.bay / 2 - 0.07, S.bay / 2 - 0.045, abs(bu)).mul(near);
    const pane = rect(S.half, S.lo + 0.07, S.hi - 0.07).mul(float(1).sub(post)).mul(open);
    const grain = worldNoise(2.3), speck = step(0.7, worldNoise(17)).mul(fine).mul(0.1);
    const wall = mix(vec3(0.2, 0.165, 0.135), vec3(0.28, 0.235, 0.19), grain).mul(float(1).sub(speck))
      .mul(float(1).sub(rect(S.half + 0.1, S.lo - 0.35, S.lo - 0.02, 0.05).mul(open).mul(0.1))); // (the band's sill)
    const { id, tone, lit } = glassOf(bay, storey, half, 21);
    const blind = step(float(S.hi - 0.07).sub(step(0.62, id).mul(0.9)), fv).mul(pane).mul(near);
    let c = mix(wall, vec3(0.03, 0.028, 0.025), band);
    c = mix(c, tone, pane);
    c = mix(c, vec3(0.42, 0.4, 0.36), blind);
    m.colorNode = c;
    const shiny = pane.mul(float(1).sub(blind));
    m.roughnessNode = mix(float(0.92), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.5);
    m.emissiveNode = lit.mul(pane).mul(glow.mul(1.1));
    M.oss = m;
  }
  // The middle house: boards with battens over their joints, every 0.3 m, in its two greens (the vertices' colours)
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 }), tint = attribute('color', 'vec3');
    const f = abs(fract(U.div(0.3)).sub(0.5)), batten = smoothstep(0.2, 0.16, f), shade = smoothstep(0.2, 0.24, f).mul(smoothstep(0.34, 0.26, f));
    const even = fade(25, 90), rows = batten.mul(0.34).sub(shade.mul(0.4)).mul(even);
    m.colorNode = tint.mul(float(0.9).add(rows).add(worldNoise(0.8).sub(0.5).mul(0.16)).add(hash(floor(U.div(0.3)).add(311)).sub(0.5).mul(0.12).mul(even)));
    M.mid = m;
  }
  // The Primarschule: grey-brown concrete, a band of windows per floor, every other bay closed by dark brown louvres
  {
    const S = SKIN.prim, m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { half, bay, bu, storey, open, rect } = windowGrid({ bay: S.bay, storey: S.storey, closed: closed('prim'), winHalf: S.half });
    const band = rect(S.half, S.lo, S.hi).mul(open);
    const post = smoothstep(S.bay / 2 - 0.06, S.bay / 2 - 0.035, abs(bu)).mul(near);
    const inner = rect(S.half, S.lo + 0.06, S.hi - 0.06).mul(float(1).sub(post)).mul(open);
    // (the louvres: every other bay, a few more and fewer; their slats upright)
    const odd = step(0.25, fract(bay.mul(0.5)));
    const flip = step(0.86, hash(bay.mul(5.3).add(storey.mul(11.7)).add(half.mul(2.9))));
    const louvre = abs(odd.sub(flip)).mul(inner);
    const slat = smoothstep(0.3, 0.45, abs(fract(bu.div(0.11)).sub(0.5))).mul(fine);
    const pane = inner.mul(float(1).sub(louvre));
    const grain = worldNoise(2.0), speck = step(0.72, worldNoise(15)).mul(fine).mul(0.1);
    const wall = mix(vec3(0.18, 0.16, 0.135), vec3(0.25, 0.22, 0.185), grain).mul(float(1).sub(speck));
    const { tone, lit } = glassOf(bay, storey, half, 47);
    let c = mix(wall, vec3(0.04, 0.03, 0.022), band);
    c = mix(c, tone, pane);
    c = mix(c, mix(vec3(0.075, 0.038, 0.02), vec3(0.04, 0.02, 0.012), slat), louvre);
    m.colorNode = c;
    m.roughnessNode = mix(float(0.92), float(0.12), pane).sub(louvre.mul(0.25));
    m.metalnessNode = pane.mul(0.5);
    m.emissiveNode = lit.mul(pane).mul(glow.mul(1.1));
    M.prim = m;
  }
  // The glass of the middle house and the clerestory (their frames are trim): panes of 1.25 × 1.6 m in two tones, at night
  // the ground floor's lights on (v from 100) and one window in six
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.7 });
    const paneId = hash(floor(U.div(1.25)).mul(13.1).add(floor(V.div(1.6)).mul(7.3)));
    m.colorNode = mix(vec3(...GLASS), vec3(0.1, 0.12, 0.13), paneId.mul(0.6).add(worldNoise(0.1).mul(0.4)));
    const on = step(100, V).max(step(0.84, hash(floor(U.div(4.5)).mul(5.3).add(floor(V.div(3)).mul(17.9)))));
    m.emissiveNode = vec3(1.0, 0.86, 0.66).mul(paneId.mul(0.4).add(0.6)).mul(glow.mul(0.3)).mul(on);
    M.glass = m;
  }
  return M;
}

// --- The poster on the lane and the lattices beside the windows: one canvas atlas -------------------------------------
const ATLAS_SIZE = [512, 512];
export const ATLAS = {
  poster: [0, 0, 256, 360], // on the Oberstufenschulhaus' wall on the lane
  lattice: [264, 0, 120, 448] // a lattice beside a window (0.55 × 2 m)
};

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // (a children's poster, drawn freely: coloured squares, a sun, a house, a tree)
  cell('poster', (w, h) => {
    g.fillStyle = '#f4f1e6'; g.fillRect(0, 0, w, h);
    const colours = ['#e8442e', '#f2b51c', '#3f8fd4', '#4bab4f', '#9a4fc0', '#ef7fb0'];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
      g.fillStyle = colours[(i * 3 + j * 5) % 6];
      g.fillRect(16 + j * 58, 190 + i * 26, 46, 20);
    }
    g.fillStyle = '#f2b51c'; g.beginPath(); g.arc(w * 0.75, 52, 30, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e8442e'; g.beginPath(); g.moveTo(30, 110); g.lineTo(90, 60); g.lineTo(150, 110); g.closePath(); g.fill();
    g.fillStyle = '#3f8fd4'; g.fillRect(42, 110, 96, 62);
    g.fillStyle = '#4bab4f'; g.beginPath(); g.arc(200, 120, 28, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#7a4a24'; g.fillRect(194, 140, 12, 32);
    g.strokeStyle = '#2b2b2b'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  });
  cell('lattice', (w, h) => {
    g.fillStyle = '#20261f'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#6f8a5c'; g.lineWidth = 9;
    for (let d = -h; d < w + h; d += 30) for (const k of [1, -1]) { g.beginPath(); g.moveTo(d, k > 0 ? 0 : h); g.lineTo(d + h * 0.62, k > 0 ? h : 0); g.stroke(); }
    g.lineWidth = 16; g.strokeRect(4, 4, w - 8, h - 8);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  coping: [0.3, 0.29, 0.27], white: [0.6, 0.6, 0.575], dark: [0.04, 0.038, 0.035],
  post: [0.4, 0.38, 0.35], slab: [0.42, 0.41, 0.39], plinth: [0.22, 0.21, 0.2], rail: [0.2, 0.2, 0.2],
  // (the middle house's timber: the boarding, the bands of battens, the posts and lower edges; copper, frames, blinds)
  green: [0.25, 0.31, 0.18], battens: [0.125, 0.145, 0.095], pale: [0.4, 0.44, 0.28], copper: [0.2, 0.075, 0.04], honey: [0.42, 0.26, 0.1], blind: [0.62, 0.23, 0.06], pane: [0.05, 0.06, 0.065]
};

/** A wall's corner in the world: s along it, y up */
const at = (F, s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };

/** The highest (or lowest) ground along a wall, half a metre before it, from s0 to s1 */
export function groundAlong(F, { s0 = 0, s1 = F.len, low = false, out = 0.5 } = {}) {
  let y = low ? Infinity : -Infinity;
  const n = Math.max(1, Math.ceil((s1 - s0) / 1.5));
  for (let i = 0; i <= n; i++) {
    const g = groundHeight(...onWall(F, s0 + (s1 - s0) * i / n, out));
    y = low ? Math.min(y, g) : Math.max(y, g);
  }
  return y;
}

/** A school's wall from y0 to y1 on a part's grid: `kind` 'win' (windows) or 'plain' (closed) */
function wall(B, skin, line, F, y0, y1, kind) {
  if (y1 - y0 < 0.01) return;
  const mid = F.len / 2, off = kind === 'win' ? 0 : closed(skin);
  const v = (y) => y - line + up(skin) - off;
  B.quad(skin, at(F, 0, y0), at(F, F.len, y0), at(F, F.len, y1), at(F, 0, y1), [[-mid, v(y0)], [mid, v(y0)], [mid, v(y1)], [-mid, v(y1)]], { half: kind === 'win' ? mid : 0 });
}

/** A strip of glass from y0 to y1 (uv: metres along the wall, up from its foot), its frames (`step` apart, a transom) */
function glazing(B, F, y0, y1, frame, { step = 1.25, transom = null } = {}) {
  if (y1 - y0 < 0.3) return;
  B.quad('glass', at(F, 0, y0), at(F, F.len, y0), at(F, F.len, y1), at(F, 0, y1), [[0, 0], [F.len, 0], [F.len, y1 - y0], [0, y1 - y0]]);
  const n = Math.max(1, Math.round(F.len / step));
  for (let i = 0; i <= n; i++) {
    const s = F.len * i / n;
    B.box('trim', F, Math.max(0, s - 0.045), Math.min(F.len, s + 0.045), 0, 0.1, y0, y1, frame);
  }
  for (const y of [y0, y1 - 0.08, ...(transom !== null && y0 + transom < y1 - 0.5 ? [y0 + transom] : [])]) B.box('trim', F, 0, F.len, 0, 0.1, y, y + 0.08, frame);
}

const ato = (F, s, y, o) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
/** A flat face before a wall: s0…s1 along it, y0…y1 up, `o` out of it */
function face(B, bucket, F, s0, s1, y0, y1, o, colour) {
  if (s1 - s0 < 0.02 || y1 - y0 < 0.02) return;
  B.quad(bucket, ato(F, s0, y0, o), ato(F, s1, y0, o), ato(F, s1, y1, o), ato(F, s0, y1, o), [[s0, y0], [s1, y0], [s1, y1], [s0, y1]], { colour });
}
/** A pane from s0 to s1 (`lit`: with the ground floor's lights at night); on the phone plain dark glass */
function pane(B, F, s0, s1, y0, y1, o, lit = false) {
  if (QUALITY.simpleMaterials && !lit) { face(B, 'trim', F, s0, s1, y0, y1, o, C.pane); return; }
  const v = lit ? 100 : 30 + y0;
  B.quad('glass', ato(F, s0, y0, o), ato(F, s1, y0, o), ato(F, s1, y1, o), ato(F, s0, y1, o), [[s0, v], [s1, v], [s1, v + y1 - y0], [s0, v + y1 - y0]]);
}
/** A timber window: its pane, its frame and `parts` lights */
function timberWindow(B, F, s0, s1, [y0, y1], parts, o = 0.02) {
  pane(B, F, s0, s1, y0, y1, o);
  for (let i = 0; i <= parts; i++) { const s = s0 + ((s1 - s0) * i) / parts; face(B, 'trim', F, Math.max(s0, s - 0.06), Math.min(s1, s + 0.06), y0, y1, o + 0.04, C.honey); }
  for (const y of [y0, y1 - 0.1]) face(B, 'trim', F, s0, s1, y, y + 0.1, o + 0.05, C.honey);
}
/** A band of battens along a wall with its copper edge on top and the pale board under it */
function band(B, F, y0, y1, colour = C.battens) {
  const o = 0.14, e = 0.14;
  face(B, 'mid', F, -e, F.len + e, y0 + 0.28, y1, o, colour);
  B.box('trim', F, -e - 0.03, F.len + e + 0.03, 0, o + 0.05, y1 - 0.02, y1 + 0.06, C.copper);
  B.box('trim', F, -e - 0.03, F.len + e + 0.03, 0, o + 0.03, y0, y0 + 0.28, C.pale);
}

/** One of the middle house's long sides: its rows of windows by bays, the bands between them, `top` where the highest begins */
function longSide(B, F, { rows, foot }, top, bandTop) {
  const T = SCHULEN.timber, w = F.len / T.bays;
  band(B, F, top, bandTop);
  rows.forEach((row, r) => {
    const under = r + 1 < rows.length ? rows[r + 1][1] : foot;
    band(B, F, under, row[0]);
    for (let b = 0; b < T.bays; b++) {
      const s0 = b * w + T.post / 2, s1 = (b + 1) * w - T.post / 2, blind = T.awnings.some(([i, j]) => i === b && j === r);
      for (const [a, c] of [[s0, s0 + 0.55], [s1 - 0.55, s1]]) B.decal(F, a, c, 0.06, row[0], row[1], 'lattice');
      timberWindow(B, F, s0 + 0.55, s1 - 0.55, row, 3);
      if (blind) face(B, 'trim', F, s0 + 0.5, s1 - 0.5, (row[0] + row[1]) / 2, row[1], 0.12, C.blind);
    }
    for (let b = 0; b <= T.bays; b++) {
      const s = b * w, a = Math.max(0, s - T.post / 2), c = Math.min(F.len, s + T.post / 2);
      B.box('trim', F, a, c, 0, 0.1, row[0], row[1], C.pale, { back: false, under: false });
    }
  });
}

// The middle house: its two long sides, its ends in boarding, the terrace behind the lane's wall, the roofs; towards the
// playground the open ground floor on its deck. Returns its colliders' boxes
function buildTimberHouse(B) {
  const T = SCHULEN.timber, p = partById('mid-house'), top = p.top, { west, east, north, south, ground } = timberFrames(), boxes = [];
  const R = T.terrace, [o0, o1] = R.open, low = SCHULEN.base, wide = north.len;
  const groundDepth = Math.hypot(p.ground[3][0] - p.ground[0][0], p.ground[3][1] - p.ground[0][1]); // (down to the set-back ground floor)
  // the lane: three rows of windows, over them the terrace's wall with an opening a bay, a concrete foot
  longSide(B, west, T.west, T.west.rows[0][1], o0);
  face(B, 'mid', west, 0, west.len, T.west.foot, T.west.rows[0][1], 0, C.battens);
  face(B, 'trim', west, 0, west.len, low, T.west.foot, 0.02, C.post);
  const w = west.len / T.bays;
  for (let b = 0; b <= T.bays; b++) B.box('trim', west, Math.max(0, b * w - 0.5), Math.min(west.len, b * w + 0.5), -R.wall, 0.05, o0, o1, C.green);
  B.box('mid', west, 0, west.len, -R.wall, 0.14, o1, top, C.battens);
  B.box('mid', west, 0, west.len, -R.wall, 0, R.floor, o0, C.green);
  // the playground: three rows of windows under a high band, the ground floor set back behind posts
  longSide(B, east, T.east, T.east.rows[0][1], top);
  face(B, 'mid', east, 0, east.len, T.east.foot, top, 0, C.battens);
  // the ends: boarding, the bands' edges, windows, the terrace's openings (`x`: m in from the playground's side)
  for (const [F, at0] of [[north, (x) => x], [south, (x) => wide - x]]) {
    const span = (a, b) => [Math.min(at0(a), at0(b)), Math.max(at0(a), at0(b))], half = wide - T.part, inner = wide - groundDepth;
    const [e0, e1] = span(0, half), [w0, w1] = span(half, wide);
    face(B, 'mid', F, e0, e1, T.east.foot, top, 0, C.green);
    face(B, 'mid', F, w0, w1, T.west.foot, R.floor, 0, C.green);
    face(B, 'trim', F, ...span(half, wide), low, T.west.foot, 0, C.post);
    face(B, 'trim', F, ...span(inner, half), low, T.east.foot, 0, C.post);
    // (the terrace's wall round its two openings)
    const holes = T.ends.west.map(([a, b]) => span(a, b)).sort((a, b) => a[0] - b[0]);
    let s = w0;
    for (const [a, b] of [...holes, [w1, w1]]) { if (a - s > 0.02) B.box('mid', F, s, a, -R.wall, 0, o0, o1, C.green); s = b; }
    B.box('mid', F, w0, w1, -R.wall, 0, o1, top, C.green); B.box('mid', F, w0, w1, -R.wall, 0, R.floor, o0, C.green);
    for (const [rows, xs, [a, b], foot] of [[T.east.rows, T.ends.east, [e0, e1], T.east.foot], [T.west.rows, T.ends.west, [w0, w1], T.west.foot]]) {
      rows.forEach((row, r) => {
        for (const [x0, x1] of xs) { const [q0, q1] = span(x0, x1); timberWindow(B, F, q0, q1, row, Math.max(1, Math.round((q1 - q0) / 0.85))); }
        B.box('trim', F, a, b, 0, 0.1, row[1], row[1] + 0.25, C.pale, { back: false });
        if (r === rows.length - 1) B.box('trim', F, a, b, 0, 0.1, foot, foot + 0.25, C.pale, { back: false });
      });
    }
    // (a copper pipe where the two halves meet)
    B.box('trim', F, at0(half) - 0.06, at0(half) + 0.06, 0, 0.12, T.west.foot, top, C.copper, { back: false });
    B.box('trim', F, -0.16, wide + 0.16, -0.3, 0.16, top, top + 0.07, C.copper);
  }
  for (const F of [west, east]) B.box('trim', F, -0.16, F.len + 0.16, -0.36, 0.19, top, top + 0.07, C.copper);
  // the terrace: its floor, the wall behind it with doors and windows; the main roof, its parapet's inner sides, the
  // atrium's glass roof, the rows of panels
  const at2 = (s, o) => onWall(west, s, -o), L = west.len;
  flatRoof(B, [at2(0, 0.1), at2(L, 0.1), at2(L, R.depth), at2(0, R.depth)], R.floor);
  const back = wallFrame(at2(0, R.depth), at2(L, R.depth));
  face(B, 'mid', back, 0, L, R.floor, top, 0, C.green);
  for (let b = 0; b < T.bays; b++) timberWindow(B, back, b * w + 0.7, (b + 1) * w - 0.7, [R.floor + 0.15, o1], 3);
  for (const s of [0.34 * L, 0.68 * L]) B.box('mid', west, s - 3.2, s + 3.2, -R.depth, -R.depth + 2.1, R.floor, top, C.green, { top: 'roof' }); // (the stairs)
  flatRoof(B, [at2(0, R.depth - 0.02), at2(L, R.depth - 0.02), at2(L, wide), at2(0, wide)], T.roof);
  for (const [a, b] of [[at2(L, wide - 0.3), at2(0, wide - 0.3)], [at2(0.3, wide), at2(0.3, R.depth)], [at2(L - 0.3, R.depth), at2(L - 0.3, wide)]]) { const I = wallFrame(b, a); face(B, 'trim', I, 0, I.len, T.roof, top + 0.02, 0, C.coping); const O = wallFrame(a, b); face(B, 'trim', O, 0, O.len, T.roof, top + 0.02, 0, C.coping); }
  const G = T.light;
  B.box('trim', west, G.s0, G.s1, -G.to, -G.from, T.roof, G.y, C.dark, { top: 'glass' });
  for (const o of T.solar) for (let s = 2; s < L - 4; s += 4.1) {
    const P = (x, q, y) => ato(west, x, y, -q);
    B.quad('trim', P(s, o, T.roof + 0.12), P(s + 3.8, o, T.roof + 0.12), P(s + 3.8, o + 1, T.roof + 0.42), P(s, o + 1, T.roof + 0.42), undefined, { colour: [0.02, 0.024, 0.035] });
  }
  // the ground floor towards the playground: its glazed front set back, the ceiling, the posts, the deck with its railing
  const K = T.deck, deck = deckRing(), gl = ground.len;
  face(B, 'trim', ground, 0, gl, low, K.y, 0, C.plinth);
  for (let b = 0; b < T.bays; b++) {
    pane(B, ground, b * w, (b + 1) * w, K.y, T.east.foot, 0.02, true);
    for (let i = 0; i < 4; i++) face(B, 'trim', ground, b * w + (i * w) / 4 - 0.05 + (i || b ? 0 : 0.05), b * w + (i * w) / 4 + 0.05, K.y, T.east.foot, 0.06, C.battens);
  }
  face(B, 'trim', ground, 0, gl, K.y, K.y + 0.25, 0.07, C.battens); face(B, 'trim', ground, 0, gl, T.east.foot - 0.25, T.east.foot, 0.07, C.battens);
  const c0 = onWall(ground, 0), c1 = onWall(ground, gl), e0 = onWall(east, 0), e1 = onWall(east, east.len), up = ([x, z]) => [x, T.east.foot, z];
  B.quad('trim', up(c0), up(e0), up(e1), up(c1), undefined, { colour: C.pale }); B.quad('trim', up(c1), up(e1), up(e0), up(c0), undefined, { colour: C.pale });
  for (const b of K.posts) {
    const s = Math.min(east.len - 0.35, Math.max(0.35, b * w)), box = { F: east, s0: s - 0.25, s1: s + 0.25, o0: -0.55, o1: -0.05, y0: K.y, y1: T.east.foot };
    B.box('trim', east, box.s0, box.s1, box.o0, box.o1, box.y0, box.y1, C.pale); boxes.push(box);
  }
  flatRoof(B, outwardRing(deck), K.y, { bucket: 'trim', colour: C.plinth });
  const rim = outwardRing(deck);
  for (let i = 0; i < rim.length; i++) { const F = wallFrame(rim[i], rim[(i + 1) % rim.length]); face(B, 'trim', F, 0, F.len, low, K.y, 0, C.post); }
  // (the railing, open at the north end, where the ground is level with the deck)
  const r1 = east.len - K.from, o = K.out - 0.12;
  B.box('trim', east, 0, r1, o, o + 0.05, K.y + K.rail - 0.05, K.y + K.rail, C.rail);
  for (let s = 0; s < r1; s += 0.3) face(B, 'trim', east, s, s + 0.03, K.y, K.y + K.rail, o + 0.03, C.rail);
  for (let s = 0; s < r1; s += 0.3) { const q = (x, y) => ato(east, x, y, o + 0.02); B.quad('trim', q(s + 0.03, K.y), q(s, K.y), q(s, K.y + K.rail), q(s + 0.03, K.y + K.rail), undefined, { colour: C.rail }); }
  boxes.push({ F: east, s0: 0, s1: r1, o0: o - 0.02, o1: o + 0.08, y0: K.y, y1: K.y + K.rail });
  return boxes;
}
// The roofs over the ways beside it: slabs with a white edge on posts, railings on them. Returns the posts' boxes
function buildCanopy(B, c) {
  const ring = outwardRing(c.ring), boxes = [];
  flatRoof(B, ring, c.top);
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
    const t = [i, j, k].map((n) => [ring[n][0], c.top - c.thick, ring[n][1]]), up = (t[1][2] - t[0][2]) * (t[2][0] - t[0][0]) - (t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) > 0;
    B.tri('trim', ...(up ? [t[0], t[2], t[1]] : t), undefined, { colour: C.slab });
  }
  for (let i = 0; i < ring.length; i++) { const F = wallFrame(ring[i], ring[(i + 1) % ring.length]); B.box('trim', F, -0.04, F.len + 0.04, -0.12, 0.06, c.top - c.thick - 0.02, c.top + 0.08, C.white); }
  for (const i of c.rails) {
    const F = wallFrame(c.ring[i], c.ring[(i + 1) % c.ring.length]), R = wallFrame(c.ring[(i + 1) % c.ring.length], c.ring[i]), F0 = F.len;
    B.box('trim', F, 0.1, F0 - 0.1, -0.12, -0.06, c.top + 1, c.top + 1.06, C.rail);
    for (let s = 0.1; s < F0 - 0.1; s += 0.3) { face(B, 'trim', F, s, s + 0.03, c.top, c.top + 1, -0.09, C.rail); face(B, 'trim', R, F0 - s - 0.03, F0 - s, c.top, c.top + 1, 0.09, C.rail); }
  }
  const F = wallFrame(c.ring[0], c.ring[1]);
  for (const [x, z] of c.posts) {
    const s = (x - F.a[0]) * F.u[0] + (z - F.a[1]) * F.u[1], o = (x - F.a[0]) * F.n[0] + (z - F.a[1]) * F.n[1], g = groundHeight(x, z);
    const box = { F, s0: s - 0.2, s1: s + 0.2, o0: o - 0.2, o1: o + 0.2, y0: g, y1: c.top - c.thick };
    B.box('trim', F, box.s0, box.s1, box.o0, box.o1, g - 0.5, box.y1, C.post); boxes.push(box);
  }
  return boxes;
}

// A school's volume: its walls from the base (or its foot) up to its roof, cut into a closed plinth under the windows
// over the highest ground along each wall, the floors with windows and the parapet; the coping, the roof
function buildPart(B, school, p) {
  const ring = outwardRing(p.ring), skin = school.skin, S = SKIN[skin], y0 = p.foot ?? SCHULEN.base, top = p.top;
  const line = p.line ?? top;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    if (p.clerestory) {
      wall(B, skin, line, F, y0, y0 + 0.45, 'plain');
      glazing(B, F, y0 + 0.45, top - 0.4, C.dark, { step: 1.3 });
      wall(B, skin, line, F, top - 0.4, top, 'plain');
    } else if (p.windows === false || F.len < (p.minWindowed ?? 2.4)) {
      wall(B, skin, line, F, y0, top, 'plain');
    } else {
      const from = windowsFrom(p.line, S.storey, groundAlong(F) + 0.25, S.lo);
      wall(B, skin, line, F, y0, from, 'plain');
      wall(B, skin, line, F, from, p.line, 'win');
      wall(B, skin, line, F, p.line, top, 'plain');
    }
    B.box('trim', F, -0.05, F.len + 0.05, -0.28, 0.06, top - 0.14, top + 0.1, C.coping);
  }
  flatRoof(B, ring, top);
}

// The poster on the Oberstufenschulhaus' wall on the lane, by the way to the playground
function buildPoster(B) {
  const P = SCHULEN.poster, r = partById('oss-block').ring, F = wallFrame(r[2], r[1]), y = groundAlong(F, { s0: P.s, s1: P.s + P.w });
  B.box('trim', F, P.s - 0.06, P.s + P.w + 0.06, 0, 0.05, y + P.y0 - 0.06, y + P.y1 + 0.06, C.dark);
  B.decal(F, P.s, P.s + P.w, 0.07, y + P.y0, y + P.y1, 'poster');
}

/** A thin oriented box collider in a wall's frame (s along it, o out of it), at world heights */
function collider({ F, s0, s1, o0, o1, y0, y1 }) {
  const [cx, cz] = onWall(F, (s0 + s1) / 2, (o0 + o1) / 2), hx = (s1 - s0) / 2, hz = (o1 - o0) / 2;
  const cs = F.u[0], sn = -F.u[1]; // (the box's long axis in the world: (cs, −sn), js/buildings.js)
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}

/**
 * Builds the three schools and the roofs between them into `scene`. Returns { group, colliders }: the posts of the middle
 * house's open ground floor and its railing, the roofs' posts (the walls are the surveyed outlines', js/buildings.js), at
 * world heights.
 */
export function buildSchulenPlatz(scene) {
  const root = new THREE.Group();
  root.name = 'Schulen Platz';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: [...Object.keys(SKIN), 'mid'], name: 'Schulen Platz' }), M = materials();
  for (const s of SCHULEN.schools) for (const p of s.parts) if (!p.timber) buildPart(B, s, p);
  const boxes = [...buildTimberHouse(B), ...SCHULEN.canopies.flatMap((c) => buildCanopy(B, c))];
  buildPoster(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('schulen-platz', { group: root, colliders: boxes.map(collider) });
}
