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
import { PMOD, bayRing, dormerRing, frontMid, groundOutlines, onWall, outwardRing, porchRing, wallFrame, wallTop } from './pmod-data.js';

export { PMOD };

// The PMOD/WRC rebuilt by hand (js/pmod-data.js), standing in for its swissBUILDINGS3D volumes, which the streamed
// tiles drew as a white block with the town houses' windows: the surveyed walls in cream plaster on a rubble-stone
// plinth, a window in a white frame in every bay of every floor (drawn by the wall's material from its uv: metres along
// the wall from its middle, metres up the floors' grid), the surveyed roofs with their eaves, soffits and fascias, the
// southern slopes in dark solar panels, the back's in bare metal; on the front the central bay rising through the
// dormer storey to the drum and the silver dome with its slit, the porch with the round-arched entrance and its steps;
// the wing's gable with its timber bargeboards, the arched door under its curved hood, its few windows; the attic on
// the east-south-east end with its round window and the deck on top, railed, with the radiometers; the concrete stair
// on the back. Six meshes: the walls, the roofs, the solar panels, the glass, the trim (one vertex-coloured mesh) and
// the doors and the round window (one canvas atlas).

excludeBuildings(PMOD.exclude);
// (the player's walls on the surveyed volumes, the bay, the porch and the stair, not on OSM's outline: js/landmarks.js)
SURVEYED_FOOTPRINTS.set(PMOD.osm, groundOutlines());

const BAY = 1.95; // a window's bay along a wall
const STOREY = PMOD.storey;
// v of a wall: metres up the floors' grid, a floor's top at every multiple of STOREY (the part's `line` at 40 of them);
// closed walls carry v − CLOSED, the stone plinth v − 2 CLOSED
const UP = 40 * STOREY;
const CLOSED = 300 * STOREY;
// A window in its storey (m up from the floor's foot) and its half width
const WIN = { lo: 0.85, hi: 2.75, half: 0.55 };

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const PLASTER = [0.52, 0.45, 0.32], FRAME = [0.6, 0.6, 0.58], STONE = [0.2, 0.19, 0.17];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.42, 0.43, 0.44], 0.42, 0.55);
  M.pv = SIMPLE_SKINS.snowRoof([0.04, 0.05, 0.075], 0.3, 0.35);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a lit band per floor at night, js/landmark-buildings.js SIMPLE_SKINS; the
    // plinth's stone in the trim)
    M.plaster = SIMPLE_SKINS.windowed([0.5, 0.44, 0.32], STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.9, 0.3, { bay: BAY, half: WIN.half });
    M.glass = SIMPLE_SKINS.glow([0.06, 0.07, 0.08], 0.15, 0.6, [1.0, 0.82, 0.58], 0.25);
    return M;
  }
  const U = uv().x, V = uv().y;
  const near = fade(140, 420), fine = fade(8, 28);
  const glow = nightGlow();
  // Cream plaster with a window per bay and floor: a white frame, a post in its middle, a transom with a row of small
  // panes over it, a stone sill; a blind drawn in some. Under it the plinth of coursed rubble
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
    const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: WIN.half });
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: WIN.half, lo: WIN.lo, hi: WIN.hi, sill: { half: WIN.half + 0.09, lo: WIN.lo - 0.1, hi: WIN.lo } });
    const win = sunk.win;
    const top = WIN.hi - 0.62;
    const bars = smoothstep(0.04, 0.025, abs(sunk.u)).max(smoothstep(0.035, 0.02, abs(sunk.v.sub(top))))
      .max(smoothstep(0.03, 0.018, abs(abs(sunk.u).sub(WIN.half / 3))).mul(step(top, sunk.v)));
    const pane = sunk.rect(WIN.half - 0.07, WIN.lo + 0.07, WIN.hi - 0.07).mul(float(1).sub(bars.mul(near))).mul(open);
    const sill = sunk.flat(rect(WIN.half + 0.09, WIN.lo - 0.1, WIN.lo).mul(open).mul(near));
    const stain = rect(WIN.half, WIN.lo - 0.8, WIN.lo - 0.1, 0.2).mul(open).mul(0.05);
    const wall = mix(vec3(...PLASTER).mul(0.92), vec3(...PLASTER).mul(1.05), worldNoise(0.3)).mul(float(1).sub(stain));
    // the plinth: courses 0.38 m high, stones 0.6–1.2 m long, each its own shade, the joints lighter
    const stone = step(V, -1.5 * CLOSED);
    const row = floor(V.div(0.38)), rv = fract(V.div(0.38));
    const len = hash(row.mul(3.7)).mul(0.6).add(0.6), su = U.add(hash(row.mul(9.1)).mul(2)).div(len);
    const sid = hash(floor(su).mul(17.3).add(row.mul(31.1)));
    const joint = smoothstep(0.1, 0.04, rv).max(smoothstep(0.92, 0.97, rv)).max(smoothstep(0.08, 0.02, fract(su)).max(smoothstep(0.95, 0.99, fract(su)))).mul(fine);
    const rubble = mix(mix(vec3(0.13, 0.125, 0.115), vec3(0.27, 0.25, 0.22), sid), vec3(0.34, 0.33, 0.31), joint.mul(0.7));
    const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(half.mul(13.1)));
    const drawn = step(0.7, id).mul(mix(float(0.35), float(1), step(0.9, id)));
    const blind = step(float(WIN.hi - 0.07).sub(drawn.mul(WIN.hi - WIN.lo - 0.14)), sunk.v).mul(pane).mul(near);
    const glassC = mix(vec3(0.02, 0.026, 0.032), vec3(0.07, 0.09, 0.1), worldNoise(0.07));
    let c = mix(wall, vec3(0.42, 0.41, 0.38), sill);
    c = mix(c, vec3(...FRAME), win);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.5, 0.48, 0.44), blind);
    c = mix(c, rubble, stone);
    sunk.finish(m, c, vec3(0.42, 0.41, 0.38));
    const shiny = pane.mul(float(1).sub(blind));
    m.roughnessNode = mix(mix(float(0.9), float(0.12), shiny), float(0.95), stone);
    m.metalnessNode = shiny.mul(0.5);
    // (an institute: a faint light behind most panes after dusk, a few rooms lit, fewer towards midnight)
    const lit = litWindow(bay, storey.add(half.mul(3.3)), 23, { share: 0.18, late: 0.05, tone: twoTones([1.0, 0.76, 0.48], [0.85, 0.9, 1.0], 0.7) });
    m.emissiveNode = lit.add(vec3(1.0, 0.8, 0.55).mul(0.035)).mul(pane).mul(mix(float(1), float(0.4), blind)).mul(glow);
    sunk.mirror(m, shiny, id);
    M.plaster = m;
  }
  // The panes of the windows built as trim (the wing's gable, the bay's side lights): dark glass, a faint light at night
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.12, metalness: 0.5 });
    m.colorNode = mix(vec3(0.02, 0.026, 0.032), vec3(0.07, 0.09, 0.1), worldNoise(0.07));
    const lit = step(0.75, hash(floor(U.mul(0.5)).add(floor(V.mul(0.3)).mul(7.1))));
    m.emissiveNode = vec3(1.0, 0.78, 0.5).mul(lit.mul(0.6).add(0.04)).mul(glow);
    M.glass = m;
  }
  return M;
}

// --- The doors and the round window: one canvas atlas ------------------------------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  portal: [0, 0, 368, 460],
  wingDoor: [376, 0, 256, 384],
  oculus: [640, 0, 128, 128]
};

// A wall of rubble stones over the cell's rectangle (x, y, w, h px), `k` px a metre
function rubble(g, x, y, w, h, k, seed = 1) {
  g.fillStyle = '#9b9384'; g.fillRect(x, y, w, h);
  const course = 0.38 * k;
  let r = seed;
  const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  for (let cy = y + h; cy > y; cy -= course) {
    let cx = x - rnd() * k * 0.6;
    while (cx < x + w) {
      const l = (0.5 + rnd() * 0.6) * k, v = Math.round(90 + rnd() * 70);
      g.fillStyle = `rgb(${v + 8},${v + 2},${v - 8})`;
      g.fillRect(cx + 1.5, cy - course + 1.5, l - 3, course - 3);
      cx += l;
    }
  }
}

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  // The main entrance on the porch's front (4.8 × 6 m): stone piers to the arch's springing, the arch opening onto a
  // timber door with a fanlight, a light stone surround round the arch, the institute's plate on the right pier
  cell('portal', (w, h) => {
    const P = PMOD.porch.arch, k = w / 4.8, at = (y) => h - (y - P.y0) * k;
    const spring = at(P.spring), base = at(P.sill), ow = 2.2 * k, ox = (w - ow) / 2, r = ow / 2;
    rubble(g, 0, spring, w, h - spring, k, 7);
    // the surround
    g.fillStyle = '#c8c0b0';
    g.beginPath(); g.arc(w / 2, spring, r + 0.3 * k, Math.PI, 0); g.lineTo(ox + ow + 0.3 * k, spring); g.lineTo(ox - 0.3 * k, spring); g.fill();
    g.strokeStyle = 'rgba(80,70,60,0.6)'; g.lineWidth = 1.5;
    for (let i = 1; i < 9; i++) {
      const a = Math.PI + (i / 9) * Math.PI;
      g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * r, spring + Math.sin(a) * r); g.lineTo(w / 2 + Math.cos(a) * (r + 0.3 * k), spring + Math.sin(a) * (r + 0.3 * k)); g.stroke();
    }
    // the opening: dark, the door set back in it
    g.fillStyle = '#16120f';
    g.beginPath(); g.arc(w / 2, spring, r, Math.PI, 0); g.lineTo(ox + ow, base); g.lineTo(ox, base); g.fill();
    const dx = ox + 0.3 * k, dw = ow - 0.6 * k, dTop = spring;
    g.fillStyle = '#4a2c18'; g.fillRect(dx, dTop, dw, base - dTop);
    g.strokeStyle = '#2a170c'; g.lineWidth = 2;
    for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(dx + (dw * i) / 6, dTop); g.lineTo(dx + (dw * i) / 6, base); g.stroke(); }
    g.lineWidth = 3; g.beginPath(); g.moveTo(dx + dw / 2, dTop); g.lineTo(dx + dw / 2, base); g.stroke();
    // the fanlight
    g.fillStyle = '#20272c';
    g.beginPath(); g.arc(w / 2, spring, r - 0.3 * k, Math.PI, 0); g.fill();
    g.strokeStyle = '#d8d6d0'; g.lineWidth = 2;
    for (let i = 1; i < 5; i++) {
      const a = Math.PI + (i / 5) * Math.PI;
      g.beginPath(); g.moveTo(w / 2, spring); g.lineTo(w / 2 + Math.cos(a) * (r - 0.3 * k), spring + Math.sin(a) * (r - 0.3 * k)); g.stroke();
    }
    // the plate
    const px = ox + ow + 0.2 * k, py = base - 1.95 * k, pw = 0.85 * k, ph = 0.5 * k;
    g.fillStyle = '#e8e6e0'; g.fillRect(px, py, pw, ph);
    g.fillStyle = '#23303a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 15px Helvetica, Arial, sans-serif'; g.fillText('PMOD / WRC', px + pw / 2, py + ph * 0.32, pw - 6);
    g.font = '6px Helvetica, Arial, sans-serif';
    g.fillText('Physikalisch-Meteorologisches', px + pw / 2, py + ph * 0.6, pw - 6);
    g.fillText('Observatorium Davos', px + pw / 2, py + ph * 0.75, pw - 6);
    g.fillText('World Radiation Center', px + pw / 2, py + ph * 0.9, pw - 6);
  });
  // The wing's door (2.8 × 4.2 m): granite jambs and voussoirs, the timber double door with its panels, the fanlight,
  // the curved hood over it
  cell('wingDoor', (w, h) => {
    const k = w / 2.8, spring = h - 2.5 * k, ow = 1.5 * k, ox = (w - ow) / 2, r = ow / 2, jw = 0.35 * k;
    g.fillStyle = '#8c877d';
    g.fillRect(ox - jw, spring, jw, h - spring); g.fillRect(ox + ow, spring, jw, h - spring);
    g.strokeStyle = 'rgba(50,45,40,0.7)'; g.lineWidth = 1.5;
    for (let y = spring + 0.42 * k; y < h; y += 0.42 * k) { g.beginPath(); g.moveTo(ox - jw, y); g.lineTo(ox, y); g.moveTo(ox + ow, y); g.lineTo(ox + ow + jw, y); g.stroke(); }
    g.fillStyle = '#8c877d';
    g.beginPath(); g.arc(w / 2, spring, r + jw, Math.PI, 0); g.lineTo(ox + ow, spring); g.arc(w / 2, spring, r, 0, Math.PI, true); g.fill();
    for (let i = 1; i < 7; i++) {
      const a = Math.PI + (i / 7) * Math.PI;
      g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * r, spring + Math.sin(a) * r); g.lineTo(w / 2 + Math.cos(a) * (r + jw), spring + Math.sin(a) * (r + jw)); g.stroke();
    }
    // the door
    g.fillStyle = '#8a5a30';
    g.beginPath(); g.arc(w / 2, spring, r, Math.PI, 0); g.lineTo(ox + ow, h); g.lineTo(ox, h); g.fill();
    g.fillStyle = '#1e2428';
    g.beginPath(); g.arc(w / 2, spring, r - 0.1 * k, Math.PI, 0); g.fill();
    g.strokeStyle = '#6a4220'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(ox + 4, spring); g.lineTo(ox + ow - 4, spring); g.stroke();
    for (let i = 1; i < 6; i++) {
      const a = Math.PI + (i / 6) * Math.PI;
      g.beginPath(); g.moveTo(w / 2, spring); g.lineTo(w / 2 + Math.cos(a) * (r - 0.1 * k), spring + Math.sin(a) * (r - 0.1 * k)); g.stroke();
    }
    g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2, spring); g.lineTo(w / 2, h); g.stroke();
    g.strokeStyle = '#6e4624';
    for (const x0 of [ox + 0.12 * k, w / 2 + 0.1 * k]) {
      const pw = ow / 2 - 0.22 * k;
      g.strokeRect(x0, spring + 0.2 * k, pw, 0.9 * k); g.strokeRect(x0, spring + 1.3 * k, pw, 0.95 * k);
    }
    // the hood: a curved cap over the arch
    const hy = spring - r - jw - 0.08 * k;
    g.fillStyle = '#cbc4b6';
    g.beginPath();
    g.moveTo(0.05 * k, hy + 0.5 * k);
    g.bezierCurveTo(0.2 * k, hy + 0.1 * k, w / 2 - 0.7 * k, hy + 0.15 * k, w / 2 - 0.35 * k, hy - 0.35 * k);
    g.quadraticCurveTo(w / 2, hy - 0.62 * k, w / 2 + 0.35 * k, hy - 0.35 * k);
    g.bezierCurveTo(w / 2 + 0.7 * k, hy + 0.15 * k, w - 0.2 * k, hy + 0.1 * k, w - 0.05 * k, hy + 0.5 * k);
    g.lineTo(w - 0.05 * k, hy + 0.66 * k);
    g.bezierCurveTo(w - 0.35 * k, hy + 0.3 * k, w / 2 + 0.6 * k, hy + 0.35 * k, w / 2 + 0.3 * k, hy - 0.15 * k);
    g.quadraticCurveTo(w / 2, hy - 0.4 * k, w / 2 - 0.3 * k, hy - 0.15 * k);
    g.bezierCurveTo(w / 2 - 0.6 * k, hy + 0.35 * k, 0.35 * k, hy + 0.3 * k, 0.05 * k, hy + 0.66 * k);
    g.closePath(); g.fill();
  });
  // The round window in the attic: a white frame, a cross of bars
  cell('oculus', (w, h) => {
    const r = w / 2 - 2;
    g.fillStyle = '#e6e4de'; g.beginPath(); g.arc(w / 2, h / 2, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1b2125'; g.beginPath(); g.arc(w / 2, h / 2, r * 0.78, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e6e4de'; g.fillRect(w / 2 - 3, h / 2 - r, 6, 2 * r); g.fillRect(w / 2 - r, h / 2 - 3, 2 * r, 6);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  frame: FRAME, stone: STONE, sill: [0.42, 0.41, 0.38], soffit: [0.3, 0.18, 0.08], fascia: [0.33, 0.34, 0.35], fasciaPv: [0.1, 0.11, 0.13],
  timber: [0.1, 0.05, 0.025], plaster: PLASTER, cornice: [0.56, 0.5, 0.38], step: [0.33, 0.32, 0.3], concrete: [0.3, 0.3, 0.29],
  steel: [0.035, 0.035, 0.038], deck: [0.28, 0.28, 0.28], white: [0.64, 0.64, 0.62], slit: [0.03, 0.03, 0.035], metal: [0.45, 0.46, 0.47]
};
const STONE_IN_TRIM = () => QUALITY.simpleMaterials;

/** The highest ground along a wall (half a metre before it) */
function groundAlong(F, s0 = 0, s1 = F.len) {
  let hi = -Infinity;
  for (let s = s0; s <= s1 + 0.01; s += Math.max(0.5, (s1 - s0) / Math.ceil((s1 - s0) / 2))) hi = Math.max(hi, groundHeight(...onWall(F, Math.min(s, s1), 0.5)));
  return hi;
}

// A piece of wall from s0 to s1 between y0 and the top (a height, or top(s) along a profile [[s, y], …]): `kind`
// 'windows' (u from `mid`, aHalf `half`), 'closed' or 'stone'
function wallPiece(B, F, line, s0, s1, y0, top, kind, mid = (s0 + s1) / 2, half = (s1 - s0) / 2) {
  const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  const off = kind === 'windows' ? 0 : kind === 'closed' ? CLOSED : 2 * CLOSED;
  const v = (y) => y - line + UP - off;
  const prof = typeof top === 'number' ? [[s0, top], [s1, top]] : top;
  for (let i = 0; i < prof.length - 1; i++) {
    const [a, ya] = prof[i], [b, yb] = prof[i + 1];
    const p0 = Math.max(a, s0), p1 = Math.min(b, s1);
    if (p1 - p0 < 0.01) continue;
    const yAt = (s) => ya + ((yb - ya) * (s - a)) / (b - a);
    const t0 = yAt(p0), t1 = yAt(p1);
    if (t0 <= y0 + 0.005 && t1 <= y0 + 0.005) continue;
    if (kind === 'stone' && STONE_IN_TRIM()) {
      B.quad('trim', P(p0, y0), P(p1, y0), P(p1, t1), P(p0, t0), undefined, { colour: C.stone });
      continue;
    }
    B.quad('plaster', P(p0, y0), P(p1, y0), P(p1, t1), P(p0, t0),
      [[p0 - mid, v(y0)], [p1 - mid, v(y0)], [p1 - mid, v(t1)], [p0 - mid, v(t0)]], { half: kind === 'windows' ? half : 0 });
  }
}

/** The first floor's foot whose windows clear a plinth up to `plinth` (on the grid ending at `line`) */
const firstFloor = (line, plinth) => line - Math.floor((line - plinth - 0.15 + WIN.lo) / STOREY + 1e-9) * STOREY;

// A wall a → b of a volume: the stone plinth from the base to over the highest ground along it, the floors' windows
// from the first floor clearing it up to the part's line, closed plaster from there up to the roof (the attic's span
// on the east-south-east end windowed up to its windows' top)
function buildWall(B, part, a, b, { windows = true } = {}) {
  const F = wallFrame(a, b);
  if (F.len < 0.05) return F;
  const prof = wallTop(part, a, b);
  const low = Math.min(...prof.map((p) => p[1]));
  const plinth = Math.min(groundAlong(F) + 0.6, part.line - STOREY);
  const from = firstFloor(part.line, plinth);
  wallPiece(B, F, part.line, 0, F.len, PMOD.base, plinth, 'stone');
  wallPiece(B, F, part.line, 0, F.len, plinth, Math.max(plinth, from), 'closed');
  if (from < part.line) wallPiece(B, F, part.line, 0, F.len, from, Math.min(part.line, low), windows ? 'windows' : 'closed');
  const at = PMOD.attic;
  const attic = part.id === 'main' && Math.hypot(a[0] - at.a[0], a[1] - at.a[1]) < 0.06 && Math.hypot(b[0] - at.b[0], b[1] - at.b[1]) < 0.06;
  if (attic) {
    wallPiece(B, F, part.line, 0, at.from, part.line, prof, 'closed');
    wallPiece(B, F, part.line, at.to, F.len, part.line, prof, 'closed');
    wallPiece(B, F, part.line, at.from, at.to, part.line, at.windowsTo, 'windows');
    wallPiece(B, F, part.line, at.from, at.to, at.windowsTo, at.top, 'closed');
  } else wallPiece(B, F, part.line, 0, F.len, Math.min(part.line, low), prof, 'closed');
  return F;
}

// An oriented box: corner `o`, edges ax, ay, az ([x, y, z] full lengths) into `bucket` (`colour` for the trim)
function obox(B, bucket, o, ax, ay, az, colour) {
  const cr = [ax[1] * ay[2] - ax[2] * ay[1], ax[2] * ay[0] - ax[0] * ay[2], ax[0] * ay[1] - ax[1] * ay[0]];
  if (cr[0] * az[0] + cr[1] * az[1] + cr[2] * az[2] < 0) [ax, ay] = [ay, ax];
  const c = (i, j, k) => [0, 1, 2].map((n) => o[n] + i * ax[n] + j * ay[n] + k * az[n]);
  const q = (p, r, s, t) => B.quad(bucket, p, r, s, t, undefined, { colour });
  q(c(0, 0, 1), c(1, 0, 1), c(1, 1, 1), c(0, 1, 1));
  q(c(0, 0, 0), c(0, 1, 0), c(1, 1, 0), c(1, 0, 0));
  q(c(0, 1, 0), c(0, 1, 1), c(1, 1, 1), c(1, 1, 0));
  q(c(0, 0, 0), c(1, 0, 0), c(1, 0, 1), c(0, 0, 1));
  q(c(1, 0, 0), c(1, 1, 0), c(1, 1, 1), c(1, 0, 1));
  q(c(0, 0, 0), c(0, 0, 1), c(0, 1, 1), c(0, 1, 0));
}
// A beam from p to q ([x, y, z]): `w` across (horizontal, square to it), `h` deep, its top `drop` m under the line
function beam(B, p, q, w, h, colour, drop = 0) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(d[0], d[2]) || 1;
  const side = [-d[2] / L * w, 0, d[0] / L * w];
  const o = [p[0] - side[0] / 2, p[1] - drop - h, p[2] - side[2] / 2];
  obox(B, 'trim', o, d, side, [0, h, 0], colour);
}
// A post at (x, z) from y0 to y1, `w` square
const post = (B, x, z, y0, y1, w, colour) => obox(B, 'trim', [x - w / 2, y0, z - w / 2], [w, 0, 0], [0, 0, w], [0, y1 - y0, 0], colour);

// A solid of revolution round (cx, cy, cz): the profile [[r, y], …] from the bottom up, `n` sides, into `bucket`
// (`colour` for the trim; `uvOf(y)` the walls' v)
function lathe(B, bucket, cx, cy, cz, prof, n, { colour = null, uvOf = null } = {}) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    for (let j = 0; j < prof.length - 1; j++) {
      const P = (k, a) => [cx + prof[k][0] * Math.cos(a), cy + prof[k][1], cz + prof[k][0] * Math.sin(a)];
      const uvs = uvOf ? [[a1, uvOf(prof[j][1])], [a0, uvOf(prof[j][1])], [a0, uvOf(prof[j + 1][1])], [a1, uvOf(prof[j + 1][1])]] : undefined;
      B.quad(bucket, P(j, a1), P(j, a0), P(j + 1, a0), P(j + 1, a1), uvs, { colour });
    }
  }
}

// A roof's triangles: the slopes facing away from the north in solar panels, the others bare metal; under each the
// soffit, round the roof's free edges the fascia
function buildRoof(B, tris) {
  const pv = (p, q, r) => {
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    return (n[1] < 0 ? -n[2] : n[2]) / l > -0.5;
  };
  const T = 0.18, down = (p) => [p[0], p[1] - T, p[2]];
  const edges = new Map(), key = (p) => `${p[0]},${p[1]},${p[2]}`;
  for (const [p, q, r] of tris) {
    // (facing up whichever way the survey turned it)
    const up = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]) > 0;
    const [a, b, c] = up ? [p, q, r] : [p, r, q];
    const bucket = pv(a, b, c) ? 'pv' : 'roof';
    B.tri(bucket, a, b, c, [a, b, c].map((s) => [s[0], s[2]]));
    B.tri('trim', down(a), down(c), down(b), undefined, { colour: C.soffit });
    for (const [s, e, o] of [[a, b, c], [b, c, a], [c, a, b]]) {
      const k = [key(s), key(e)].sort().join('|');
      if (edges.has(k)) edges.get(k).n++; else edges.set(k, { s, e, o, n: 1, bucket });
    }
  }
  for (const { s, e, o, n, bucket } of edges.values()) {
    if (n > 1) continue;
    // (a vertical strip under the edge, facing away from the triangle's third corner)
    const dx = e[0] - s[0], dz = e[2] - s[2], away = (o[0] - s[0]) * -dz + (o[2] - s[2]) * dx < 0;
    const [p, q] = away ? [s, e] : [e, s];
    B.quad('trim', down(p), down(q), q, p, undefined, { colour: bucket === 'pv' ? C.fasciaPv : C.fascia });
  }
}

// A window built as trim (for the walls the grid leaves closed): its white frame, the pane, the post and the transom,
// the stone sill; s along the wall, `half` its half width, y0–y1 the pane
function trimWindow(B, F, s, half, y0, y1) {
  B.box('trim', F, s - half - 0.09, s + half + 0.09, 0, 0.05, y0 - 0.09, y1 + 0.09, C.frame);
  const P = (u, y) => { const [x, z] = onWall(F, u, 0.055); return [x, y, z]; };
  B.quad('glass', P(s - half, y0), P(s + half, y0), P(s + half, y1), P(s - half, y1), [[s - half, y0], [s + half, y0], [s + half, y1], [s - half, y1]]);
  B.box('trim', F, s - 0.03, s + 0.03, 0.05, 0.09, y0, y1, C.frame);
  if (y1 - y0 > 1.2) B.box('trim', F, s - half, s + half, 0.05, 0.09, y1 - 0.5, y1 - 0.45, C.frame);
  B.box('trim', F, s - half - 0.14, s + half + 0.14, 0, 0.12, y0 - 0.17, y0 - 0.09, C.sill);
}

// The main block and the wing: their walls, their roofs
function buildVolumes(B) {
  for (const part of [PMOD.main, PMOD.wing]) {
    const ring = outwardRing(part.ring);
    const g = PMOD.wing.gable;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const gable = part === PMOD.wing && a === g.a && b === g.b;
      buildWall(B, part, a, b, { windows: !gable });
    }
    buildRoof(B, part.roof);
  }
}

// The east-south-east end's attic: its cheeks up from the slopes, the deck on it with the railing and the radiometers,
// the round window
function buildAttic(B) {
  const D = PMOD.deck, y = D.y, [p1, p2, r] = D.ring;
  // the cheeks: from the hip's line up to the deck (both faces)
  for (const p of [p1, p2]) {
    const lo = [p[0], 46.05, p[1]], hi = [p[0], y, p[1]], top = [r[0], y, r[1]];
    const v = (yy) => yy - PMOD.main.line + UP - CLOSED;
    B.tri('plaster', lo, hi, top, [[0, v(46.05)], [0, v(y)], [1, v(y)]]);
    B.tri('plaster', lo, top, hi, [[0, v(46.05)], [1, v(y)], [0, v(y)]]);
  }
  flatRoof(B, D.ring, y + 0.02, { bucket: 'trim', colour: C.deck });
  // the railing round the deck
  for (let i = 0; i < 3; i++) {
    const a = D.ring[i], b = D.ring[(i + 1) % 3], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.ceil(L / 1.3));
    for (let k = 0; k <= n; k++) post(B, a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, y, y + D.rail, 0.05, C.steel);
    beam(B, [a[0], y + D.rail, a[1]], [b[0], y + D.rail, b[1]], 0.06, 0.05, C.steel);
    beam(B, [a[0], y + D.rail / 2, a[1]], [b[0], y + D.rail / 2, b[1]], 0.03, 0.03, C.steel);
  }
  // the radiometers: white instruments on posts, a glass dome on each; the last a sun tracker's box
  D.instruments.forEach(([w1, w2, w3], i) => {
    const x = p1[0] * w1 + p2[0] * w2 + r[0] * w3, z = p1[1] * w1 + p2[1] * w2 + r[1] * w3;
    post(B, x, z, y, y + 0.9, 0.07, C.steel);
    if (i === D.instruments.length - 1) {
      obox(B, 'trim', [x - 0.25, y + 0.9, z - 0.2], [0.5, 0, 0], [0, 0, 0.4], [0, 0.35, 0], C.white);
      return;
    }
    lathe(B, 'trim', x, y + 0.9, z, [[0.2, 0], [0.22, 0.03], [0.2, 0.12], [0.08, 0.14]], 10, { colour: C.white });
    lathe(B, 'trim', x, y + 1.04, z, [[0.08, 0], [0.07, 0.05], [0.04, 0.08], [0, 0.09]], 8, { colour: C.metal });
  });
  // the round window
  const at = PMOD.attic, F = wallFrame(at.a, at.b), m = (at.from + at.to) / 2, o = at.oculus;
  B.decal(F, m - o.r, m + o.r, 0.03, o.y - o.r, o.y + o.r, 'oculus');
}

// The front: the central bay with its windows, the dormer storey behind it, the drum and the dome on the bay, the porch
// with the entrance and its steps
function buildFront(B) {
  const F = wallFrame(PMOD.front.a, PMOD.front.b), m = frontMid();
  const bay = PMOD.bay, dor = PMOD.dormer, main = PMOD.main;
  // The dormer storey: its face with a row of windows under its roof, its closed sides
  {
    const ring = outwardRing(dormerRing());
    for (let i = 0; i < ring.length; i++) {
      const W = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      const isFace = W.n[0] * F.n[0] + W.n[1] * F.n[1] > 0.9;
      if (isFace) {
        wallPiece(B, W, dor.line, 0, W.len, dor.foot, dor.line - STOREY, 'closed');
        wallPiece(B, W, dor.line, 0, W.len, dor.line - STOREY, dor.eave, 'windows');
      } else wallPiece(B, W, dor.line, 0, W.len, dor.foot, dor.eave, 'closed');
    }
    // its hipped roof: the eaves `overhang` out, the ridge along the front
    const o0 = dor.face + dor.overhang, o1 = dor.back, om = (o0 + o1) / 2, run = (o0 - o1) / 2;
    const s0 = m - dor.half - dor.overhang, s1 = m + dor.half + dor.overhang;
    const P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
    const e00 = P(s0, o0, dor.eave), e10 = P(s1, o0, dor.eave), e11 = P(s1, o1, dor.eave), e01 = P(s0, o1, dor.eave);
    const r0 = P(s0 + run, om, dor.ridge), r1 = P(s1 - run, om, dor.ridge);
    buildRoof(B, [[e00, e10, r1], [e00, r1, r0], [e10, e11, r1], [e11, e01, r0], [e11, r0, r1], [e01, e00, r0]]);
  }
  // The central bay: its windows up the floors (the porch before the lowest), a narrow light each side of them, closed
  // sides; its flat top under the drum
  {
    const ring = outwardRing(bayRing());
    for (let i = 0; i < ring.length; i++) {
      const W = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      const isFace = W.n[0] * F.n[0] + W.n[1] * F.n[1] > 0.9;
      const plinth = groundAlong(W) + 0.6;
      wallPiece(B, W, main.line, 0, W.len, PMOD.base, plinth, 'stone');
      if (isFace) {
        const from = firstFloor(main.line, plinth);
        wallPiece(B, W, main.line, 0, W.len, plinth, from, 'closed');
        wallPiece(B, W, main.line, 0, W.len, from, main.line, 'windows');
        wallPiece(B, W, bay.line, 0, W.len, main.line, bay.line - STOREY, 'closed');
        wallPiece(B, W, bay.line, 0, W.len, bay.line - STOREY, bay.top, 'windows');
        for (const s of [W.len / 2 - 1.62, W.len / 2 + 1.62]) {
          trimWindow(B, W, s, 0.24, main.line - STOREY + WIN.lo, main.line - STOREY + WIN.hi);
          trimWindow(B, W, s, 0.24, bay.line - STOREY + WIN.lo, bay.line - STOREY + WIN.hi);
        }
        // the cornices: under the dormer's windows, at the top
        for (const y of [main.line, bay.top - 0.18]) B.box('trim', W, -0.1, W.len + 0.1, 0, 0.14, y, y + 0.18, C.cornice);
      } else wallPiece(B, W, main.line, 0, W.len, plinth, bay.top, 'closed');
    }
    flatRoof(B, ring, bay.top, { bucket: 'roof' });
  }
  // The drum and the dome on the bay: the drum in plaster under a cornice, the dome a bell of silver metal with its
  // finial, the slit facing the valley
  {
    const d = PMOD.dome, [cx, cz] = onWall(F, m, d.at), y0 = bay.top;
    const v = (y) => y - bay.line + UP - CLOSED;
    lathe(B, 'plaster', cx, y0, cz, [[d.r, 0], [d.r, d.drum - y0]], 24, { uvOf: (y) => v(y0 + y) });
    lathe(B, 'trim', cx, d.drum - 0.12, cz, [[d.r + 0.02, 0], [d.r + 0.14, 0.06], [d.r + 0.14, 0.18], [d.r - 0.02, 0.2]], 24, { colour: C.cornice });
    const h = d.top - d.drum - 0.08;
    const bell = [[1.0, 0], [1.02, 0.06], [0.97, 0.22], [0.86, 0.42], [0.7, 0.6], [0.5, 0.76], [0.3, 0.88], [0.12, 0.97], [0, 1]];
    const prof = bell.map(([r, y]) => [r * (d.r - 0.05), 0.08 + y * h]);
    lathe(B, 'roof', cx, d.drum, cz, prof, 24);
    lathe(B, 'trim', cx, d.top, cz, [[0.06, 0], [0.06, 0.15], [0.11, 0.22], [0.08, 0.32], [0, d.finial - d.top]], 8, { colour: C.metal });
    // the slit: a dark band up the bell's front
    const a = Math.atan2(F.n[1], F.n[0]), dw = d.slit / d.r;
    for (let j = 0; j < prof.length - 2; j++) {
      const Q = (k, aa) => [cx + (prof[k][0] + 0.025) * Math.cos(aa), d.drum + prof[k][1], cz + (prof[k][0] + 0.025) * Math.sin(aa)];
      B.quad('trim', Q(j, a + dw), Q(j, a - dw), Q(j + 1, a - dw), Q(j + 1, a + dw), undefined, { colour: C.slit });
    }
  }
  // The porch before the bay: closed walls on the plinth, its flat roof with a metal edge, the entrance on its front,
  // the steps up to it
  {
    const P = PMOD.porch, ring = outwardRing(porchRing());
    for (let i = 0; i < ring.length; i++) {
      const W = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      const isFace = W.n[0] * F.n[0] + W.n[1] * F.n[1] > 0.9;
      const plinth = groundAlong(W) + 0.6;
      if (!isFace) wallPiece(B, W, main.line, 0, W.len, PMOD.base, plinth, 'stone');
      wallPiece(B, W, main.line, 0, W.len, isFace ? PMOD.base : plinth, P.top, 'closed');
      B.box('trim', W, -0.12, W.len + 0.12, -0.05, 0.12, P.top - 0.05, P.top + 0.12, C.metal, { top: 'roof' });
      if (isFace) {
        B.decal(W, 0, W.len, 0.03, P.arch.y0, P.arch.y1, 'portal');
        const g = groundHeight(...onWall(W, W.len / 2, 1.5)), sill = Math.max(g + 0.17, P.arch.sill);
        const n = Math.max(1, Math.round((sill - g) / 0.17));
        for (let k = 0; k < n; k++) B.box('trim', W, W.len / 2 - 1.5, W.len / 2 + 1.5, -0.1, 0.35 * (n - k), g - 1, g + ((sill - g) * (k + 1)) / n, C.step);
      }
    }
    flatRoof(B, ring, P.top + 0.1, { bucket: 'roof' });
  }
}

// The wing's gable: the door under its hood, the windows, the bargeboards along the verges and the tie beam at the eaves
function buildGable(B) {
  const G = PMOD.gable, F = wallFrame(PMOD.wing.gable.a, PMOD.wing.gable.b), d = G.door;
  B.decal(F, d.s - d.w / 2, d.s + d.w / 2, 0.03, d.y0, d.y1, 'wingDoor');
  const g = groundHeight(...onWall(F, d.s, 1.0));
  const n = Math.max(1, Math.round((d.sill - g) / 0.17));
  for (let k = 0; k < n; k++) B.box('trim', F, d.s - 1.1, d.s + 1.1, -0.1, 0.3 * (n - k) + 0.2, g - 1, g + ((d.sill - g) * (k + 1)) / n, C.step);
  for (const [s, half, y0, y1] of G.windows) trimWindow(B, F, s, half, y0, y1);
  // the bargeboards: under the verges from the eaves' corners to the ridge's end
  const ridge = [1063.3, 45.1, -1990.7];
  for (const e of [[1068.5, 38.5, -1987.3], [1057.9, 38.5, -1994.1]]) beam(B, e, ridge, 0.08, 0.32, C.timber, 0.1);
  B.box('trim', F, -0.6, F.len + 0.6, 0, 0.22, PMOD.wing.eave - 0.25, PMOD.wing.eave, C.timber);
}

// The stair on the back: the concrete wall beside it, the steel landings with their railings
function buildStair(B) {
  const S = PMOD.stair, F = wallFrame(PMOD.main.ring[2], PMOD.main.ring[3]);
  const g = groundAlong(F, S.from, S.to);
  B.box('trim', F, S.from, S.from + S.wall, 0, S.out, PMOD.base, S.top, C.concrete);
  for (const y of [g, ...S.landings]) {
    B.box('trim', F, S.from + S.wall, S.to, 0, S.out - 0.1, y - 0.12, y + (y === g ? 0.1 : 0.03), y === g ? C.concrete : C.steel);
    if (y === g) continue;
    B.box('trim', F, S.from + S.wall, S.to, S.out - 0.14, S.out - 0.1, y + 0.03, y + 1.05, C.steel);
    B.box('trim', F, S.to - 0.04, S.to, 0, S.out - 0.1, y + 0.03, y + 1.05, C.steel);
  }
  // the flights between the landings: a steel stringer each
  const levels = [g, ...S.landings];
  for (let i = 0; i < levels.length - 1; i++) {
    const [x0, z0] = onWall(F, S.to - 0.3, 0.5 + (i % 2) * 1.3), [x1, z1] = onWall(F, S.from + S.wall + 0.3, 0.5 + (i % 2) * 1.3);
    beam(B, [x0, levels[i] + 0.1, z0], [x1, levels[i + 1], z1], 1.0, 0.08, C.steel);
  }
}

/**
 * Builds the PMOD/WRC into `scene`. Returns { group, colliders } (no colliders of its own: the player's walls stand on
 * the surveyed outlines registered above, js/buildings.js; the porch's steps are low enough to walk up).
 */
export function buildPmod(scene) {
  const root = new THREE.Group();
  root.name = 'PMOD';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: 'plaster', name: 'PMOD' }), M = materials();
  buildVolumes(B);
  buildAttic(B);
  buildFront(B);
  buildGable(B);
  buildStair(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('pmod', { group: root, colliders: [] });
}
