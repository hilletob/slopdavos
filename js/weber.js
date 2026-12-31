import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, floor, fract, hash, length, mix, smoothstep, step, uv, vec2, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import { WEBER, annexRing, facesBack, frontOn, groundOutlines, onWall, outwardRing, partAt, wallFrame, wallStretches } from './weber-data.js';

export { WEBER };

// The house of the Bäckerei-Konditorei Weber rebuilt by hand after the user's photographs (js/weber-data.js), standing
// in for its swissBUILDINGS3D volumes: the block in pale pink plaster, three floors of windows in white surrounds and
// white frames (drawn by the wall's material from its uv: metres along the wall from its middle, metres up the floors'
// grid; on the two fronts in the photo one window per stretch where the photo has them), white bands with grey bakery
// pictograms down its corners and as a frieze under the dark brown eave, "Weber" in script on the lane's front; round
// its foot the shop wing in old rose: the bakery's windows on the Promenade, its part before the lane's front, the
// one-storey wing along the Promenade with its four dark-bronze openings, "Weber", lamps, the round baker's sign and the
// 24/7 screen, a copper edge round its roof and a grey stone plinth; at the back the white front with loggias between
// white posts and dark timber parapets. Seven meshes: three plasters, the roofs, the glazing, the trim (one
// vertex-coloured mesh) and the decals (one canvas atlas).

excludeBuildings(WEBER.exclude);
// (the player's walls on the surveyed volumes at the ground, not on OSM's outline: js/landmarks.js; the annex's are
// returned by buildWeber)
SURVEYED_FOOTPRINTS.set(WEBER.osm, groundOutlines());
// (the house's own lettering instead of js/shops.js' generic signs for the bakery and the café)
for (const id of WEBER.shops) SHOP_EXCLUSIONS.add(id);

const { storey: STOREY, bay: BAY, win: WIN, roof: ROOF } = WEBER;
// v of a wall: metres up the floors' grid, a floor's top at every multiple of STOREY (the part's `line` at 40 of them);
// closed walls carry v − CLOSED, the walls with arched windows v + ARCHED (the grid is the same)
const UP = 40 * STOREY;
const CLOSED = 300 * STOREY;
const ARCHED = 1000 * STOREY;

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const PINK = [0.6, 0.38, 0.42], ROSE = [0.36, 0.12, 0.13], WHITE = [0.58, 0.575, 0.55];
const FRAME = [0.6, 0.6, 0.58], SURROUND = [0.64, 0.635, 0.61], BRONZE = [0.07, 0.05, 0.035];
function plasterMaterial(rgb, glow, near, fine) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
  const V = uv().y;
  const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: WIN.half + 0.12 });
  // (arched: the window's head a half circle, its surround following it)
  const arched = step(UP + 500 * STOREY, V);
  const archY = WIN.hi - WIN.half;
  const archMask = (hw) => {
    const r = length(vec2(bu, fv.sub(archY).max(0)));
    return mix(rect(hw, WIN.lo + WIN.half - hw, WIN.hi + hw - WIN.half), smoothstep(hw + 0.012, hw - 0.012, r).mul(step(WIN.lo + WIN.half - hw, fv)), arched);
  };
  const surround = archMask(WIN.half + 0.12).mul(open);
  // sunk into the wall (js/window-depth.js)
  const sunk = windowDepth({ bu, fv, open, half: WIN.half, lo: WIN.lo, hi: WIN.hi, arch: arched, sill: { half: WIN.half + 0.16, lo: WIN.lo - 0.1, hi: WIN.lo } });
  const win = sunk.win;
  // (white frames: two casements and a transom a third down)
  const bars = smoothstep(0.04, 0.025, abs(sunk.u)).max(smoothstep(0.035, 0.02, abs(sunk.v.sub(WIN.hi - 0.62))).mul(float(1).sub(arched)));
  const pane = sunk.shape(0.07).mul(float(1).sub(bars.mul(near)));
  const sill = sunk.flat(rect(WIN.half + 0.16, WIN.lo - 0.1, WIN.lo).mul(open).mul(near));
  // (three small knobs over each surround, as the photo's windows have)
  const knobs = rect(0.05, WIN.hi + 0.17, WIN.hi + 0.25).max(rect(0.24, WIN.hi + 0.17, WIN.hi + 0.22).mul(step(0.16, abs(bu))))
    .mul(float(1).sub(arched)).mul(open).mul(near);
  const wall = mix(vec3(...rgb).mul(0.95), vec3(...rgb).mul(1.04), worldNoise(0.3))
    .mul(float(1).sub(smoothstep(0.03, 0.012, fv).mul(fine).mul(0.03)));
  const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(half.mul(13.1)));
  const drawn = step(0.55, id).mul(mix(float(0.35), float(1), step(0.85, id)));
  const span = WIN.hi - WIN.lo - 0.14;
  const curtain = step(float(WIN.hi - 0.07).sub(drawn.mul(span)), sunk.v).mul(pane).mul(near);
  const glassC = mix(vec3(0.02, 0.026, 0.03), vec3(0.07, 0.085, 0.095), worldNoise(0.07));
  let c = mix(wall, vec3(...SURROUND), surround.max(sill).max(knobs));
  c = mix(c, vec3(...FRAME), win);
  c = mix(c, glassC, pane);
  c = mix(c, vec3(0.6, 0.58, 0.54), curtain);
  sunk.finish(m, c, vec3(...SURROUND));
  const shiny = pane.mul(float(1).sub(curtain));
  m.roughnessNode = mix(float(0.92), float(0.12), shiny);
  m.metalnessNode = shiny.mul(0.5);
  // (flats over the shop: windows lit here and there in the evening, fewer towards midnight)
  m.emissiveNode = litWindow(bay, storey.add(half.mul(3.3)), 41, { share: 0.4, late: 0.1, tone: twoTones([1.0, 0.74, 0.46], [0.9, 0.88, 0.82], 0.75) })
    .mul(pane).mul(mix(float(1), float(0.45), curtain)).mul(glow.mul(1.05));
  sunk.mirror(m, shiny, id);
  return m;
}
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.24, 0.235, 0.23], 0.92);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a lit band per floor at night, js/landmark-buildings.js SIMPLE_SKINS)
    M.pink = SIMPLE_SKINS.windowed([0.56, 0.36, 0.4], STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.9, 0.35, { bay: BAY, half: WIN.half });
    M.white = SIMPLE_SKINS.windowed([0.52, 0.515, 0.49], STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.9, 0.35, { bay: BAY, half: WIN.half });
    M.rose = SIMPLE_SKINS.plain([0.34, 0.115, 0.125], 0.9);
    M.glass = SIMPLE_SKINS.glow([0.05, 0.055, 0.06], 0.12, 0.7, [1.0, 0.82, 0.58], 0.25);
    return M;
  }
  const U = uv().x, V = uv().y;
  const near = fade(60, 200), fine = fade(8, 28);
  const glow = nightGlow();
  M.pink = plasterMaterial(PINK, glow, near, fine);
  M.white = plasterMaterial(WHITE, glow, near, fine);
  // (the shop wing's old rose: a smooth render, no windows of its own)
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
    m.colorNode = mix(vec3(...ROSE).mul(0.94), vec3(...ROSE).mul(1.05), worldNoise(0.35));
    M.rose = m;
  }
  // The shop windows: dark-bronze mullions every 1.4 m, a transom 2.1 m up; at night the shops are shut: a faint glow
  // behind most panes, the counter's lights behind a few
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.8 });
    const mu = abs(fract(U.div(1.4)).sub(0.5));
    const frame = smoothstep(0.465, 0.48, mu).max(smoothstep(0.035, 0.02, abs(V.sub(2.1)))).max(smoothstep(0.06, 0.04, V)).mul(near.mul(0.85).add(0.15));
    const paneId = hash(floor(U.div(1.4)).mul(13.1).add(step(2.1, V).mul(7.3)));
    m.colorNode = mix(mix(vec3(0.03, 0.035, 0.04), vec3(0.09, 0.095, 0.1), paneId), vec3(...BRONZE), frame);
    m.roughnessNode = mix(float(0.08), float(0.55), frame);
    m.metalnessNode = mix(float(0.8), float(0.3), frame);
    m.emissiveNode = vec3(1.0, 0.84, 0.6).mul(float(1).sub(frame)).mul(mix(float(0.03), float(0.28), step(0.75, paneId))).mul(glow);
    M.glass = m;
  }
  return M;
}

// --- The pictograms and the lettering: one canvas atlas -----------------------------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  frieze: [0, 0, 512, 64], // a stretch of the frieze under the eave (FRIEZE m × its height)
  band: [0, 72, 72, 432], // a stretch of a corner band (its width × BAND m)
  house: [520, 0, 360, 120], // "Weber" in script on the lane's front
  wing: [520, 128, 400, 112], // "Weber" over the wing's middle opening
  sign: [80, 72, 160, 160], // the round sign with the baker
  screen: [248, 72, 96, 158] // the 24/7 screen
};
const SCRIPT = 'italic 700 {px}px "Brush Script MT", "Apple Chancery", "Lucida Calligraphy", Georgia, serif';
const script = (px) => SCRIPT.replace('{px}', px);
const cellAspect = (k) => ATLAS[k][2] / ATLAS[k][3];
// the bands' measures (m): the frieze's stretch, a corner band's stretch
export const FRIEZE = (WEBER.frieze.y1 - WEBER.frieze.y0) * cellAspect('frieze');
export const BAND = WEBER.band / cellAspect('band');

// A bakery pictogram in grey outline, `s` px across, centred at x, y: a croissant, a cup, a loaf, a slice of cake
function pictogram(g, kind, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s / 40, s / 40);
  g.strokeStyle = '#8d8a88'; g.lineWidth = 2.6; g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath();
  if (kind === 0) { // the croissant: a crescent with its ribs
    g.arc(0, 6, 16, Math.PI * 1.08, Math.PI * 1.92); g.arc(0, 14, 9, Math.PI * 1.85, Math.PI * 1.15, true); g.closePath(); g.stroke();
    for (const dx of [-6, 0, 6]) { g.beginPath(); g.moveTo(dx, -9); g.lineTo(dx * 0.7, 3); g.stroke(); }
  } else if (kind === 1) { // the cup on its saucer, steam over it
    g.moveTo(-11, -4); g.lineTo(11, -4); g.lineTo(8, 10); g.lineTo(-8, 10); g.closePath(); g.stroke();
    g.beginPath(); g.arc(13, 2, 4, -Math.PI / 2, Math.PI / 2); g.stroke();
    g.beginPath(); g.moveTo(-15, 14); g.lineTo(15, 14); g.stroke();
    g.beginPath(); g.moveTo(-3, -9); g.bezierCurveTo(-7, -13, 1, -15, -3, -19); g.stroke();
    g.beginPath(); g.moveTo(4, -9); g.bezierCurveTo(0, -13, 8, -15, 4, -19); g.stroke();
  } else if (kind === 2) { // the loaf, its cuts
    g.ellipse(0, 2, 16, 9, -0.5, 0, Math.PI * 2); g.stroke();
    for (const t of [-7, 0, 7]) { g.beginPath(); g.moveTo(t - 3, 4 - t * 0.5 + 4); g.lineTo(t + 3, -4 - t * 0.5 + 2); g.stroke(); }
  } else { // the slice of cake, its cream layer and a cherry
    g.moveTo(-14, 12); g.lineTo(14, 12); g.lineTo(14, -2); g.lineTo(-14, 4); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(-14, 8); g.lineTo(14, 5); g.stroke();
    g.beginPath(); g.arc(8, -6, 3.5, 0, Math.PI * 2); g.stroke();
  }
  g.restore();
}

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const white = '#f4efea';
  // The frieze: a white band, the pictograms in a row along it
  cell('frieze', (w, h) => {
    g.fillStyle = white; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d9d2cc'; g.fillRect(0, h - 3, w, 3);
    const n = 10;
    for (let i = 0; i < n; i++) pictogram(g, i % 4, (i + 0.5) * (w / n), h * 0.5, h * 0.62);
  });
  // A corner band: white, the pictograms one over the other, a thin grey edge each side
  cell('band', (w, h) => {
    g.fillStyle = white; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d9d2cc'; g.fillRect(0, 0, 2, h); g.fillRect(w - 2, 0, 2, h);
    const n = 7;
    for (let i = 0; i < n; i++) pictogram(g, (i * 3 + 1) % 4, w / 2, (i + 0.5) * (h / n), w * 0.66);
  });
  // "Weber" in dark script, a white halo round it (the photo's letters stand off the wall with a white edge)
  cell('house', (w, h) => {
    g.font = script(92);
    g.lineJoin = 'round'; g.strokeStyle = white; g.lineWidth = 14; g.strokeText('Weber', w / 2 + 4, h / 2 + 6, w - 30);
    g.fillStyle = '#1d1a1c'; g.fillText('Weber', w / 2, h / 2 + 2, w - 34);
  });
  // "Weber" over the wing: big dark serif letters
  cell('wing', (w, h) => {
    g.fillStyle = '#17181b'; g.font = '700 96px Georgia, "Times New Roman", serif';
    g.fillText('Weber', w / 2, h / 2 + 6, w - 12);
  });
  // The round sign: a cream disc in a dark ring, the baker in his tall cap (a simple figure, no traced mark)
  cell('sign', (w, h) => {
    const r = w / 2 - 4, cx = w / 2, cy = h / 2, ink = '#2a2224';
    g.fillStyle = '#f2ece2'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = ink; g.lineWidth = 7; g.stroke();
    g.lineWidth = 4; g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(cx - 22, cy - 18); g.lineTo(cx - 26, cy - 50); g.quadraticCurveTo(cx, cy - 70, cx + 26, cy - 50); g.lineTo(cx + 22, cy - 18); g.closePath(); g.fill(); g.stroke(); // the cap
    g.fillStyle = '#f0c9a8'; g.beginPath(); g.arc(cx, cy + 2, 22, 0, Math.PI * 2); g.fill(); g.stroke(); // the face
    g.beginPath(); g.arc(cx - 8, cy - 2, 2.5, 0, Math.PI * 2); g.arc(cx + 8, cy - 2, 2.5, 0, Math.PI * 2); g.fillStyle = ink; g.fill();
    g.beginPath(); g.arc(cx, cy + 6, 10, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); // the smile
    g.beginPath(); g.moveTo(cx - 12, cy + 14); g.quadraticCurveTo(cx - 4, cy + 10, cx, cy + 14); g.quadraticCurveTo(cx + 4, cy + 10, cx + 12, cy + 14); g.stroke(); // the moustache
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(cx - 34, cy + r - 6); g.lineTo(cx - 24, cy + 28); g.lineTo(cx + 24, cy + 28); g.lineTo(cx + 34, cy + r - 6); g.fill(); g.stroke(); // the coat
  });
  // The screen: a white page, "24/7" in a ring, two lines of text, a red bar
  cell('screen', (w, h) => {
    g.fillStyle = '#111214'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fbf8f6'; g.fillRect(5, 5, w - 10, h - 10);
    g.strokeStyle = '#c43a55'; g.lineWidth = 3; g.beginPath(); g.arc(w / 2, h * 0.42, 22, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#222'; g.font = '700 17px Helvetica, Arial, sans-serif'; g.fillText('24/7', w / 2, h * 0.42 + 1);
    g.font = '600 9px Helvetica, Arial, sans-serif'; g.fillText('Unser Smart-Store', w / 2, h * 0.64, w - 14);
    g.fillStyle = '#c43a55'; g.fillRect(14, h * 0.78, w - 28, 9);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  eave: [0.075, 0.05, 0.035], soffit: [0.11, 0.075, 0.05], bronze: BRONZE, black: [0.02, 0.02, 0.022],
  slab: [0.6, 0.595, 0.57], timber: [0.09, 0.055, 0.035], post: [0.62, 0.615, 0.59], larch: [0.5, 0.33, 0.17],
  copper: [0.52, 0.24, 0.11], stone: [0.11, 0.11, 0.115], coping: [0.42, 0.41, 0.39]
};

// The ground along a wall half a metre out of it: its highest and lowest
function groundRange(F, s0 = 0, s1 = F.len) {
  let hi = -Infinity, lo = Infinity;
  const n = Math.max(1, Math.ceil((s1 - s0) / 1.5));
  for (let i = 0; i <= n; i++) {
    const y = groundHeight(...onWall(F, s0 + ((s1 - s0) * i) / n, 0.5));
    hi = Math.max(hi, y); lo = Math.min(lo, y);
  }
  return { hi, lo };
}
const groundAlong = (F, s0, s1) => groundRange(F, s0, s1).hi;

// A strip of a wall from y0 to y1, s0 to s1 along it, into a plaster: windowed (its bays laid out from the strip's
// middle; `one`: a single window at its middle, `k` times narrower) or closed
function plaster(B, bucket, F, line, s0, s1, y0, y1, windows, { arched = false, k = 1, one = false } = {}) {
  if (y1 - y0 < 0.01 || s1 - s0 < 0.01) return;
  const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  const h = (s1 - s0) / 2, open = windows && (one || s1 - s0 >= 2.4);
  const v = (y) => y - line + UP - (open ? 0 : CLOSED) + (open && arched ? ARCHED : 0);
  const u = h * k;
  B.quad(bucket, P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[-u, v(y0)], [u, v(y0)], [u, v(y1)], [-u, v(y1)]], { half: open ? (one ? 1.2 : h) : 0 });
}
// A strip of glazing from y0 to y1, s0 to s1 along a wall (uv: metres along it, metres up from its foot)
function glass(B, F, s0, s1, y0, y1, o = 0) {
  const P = (s, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  B.quad('glass', P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[s0, 0], [s1, 0], [s1, y1 - y0], [s0, y1 - y0]]);
}
// A frame round an opening s0–s1, y0–y1 (three thin boxes, `w` wide, o0 to o1 m out of the wall)
function frame(B, F, s0, s1, y0, y1, w, o0, o1, colour) {
  B.box('trim', F, s0 - w, s0, o0, o1, y0, y1, colour);
  B.box('trim', F, s1, s1 + w, o0, o1, y0, y1, colour);
  B.box('trim', F, s0 - w, s1 + w, o0, o1, y1, y1 + w, colour);
}
// The reveals of an opening set `d` m into the wall: its sides, head and sill in the wall's plaster
function reveals(B, bucket, F, s0, s1, y0, y1, d) {
  const t = 0.02;
  B.box(bucket, F, s0 - t, s0, -d, 0, y0, y1);
  B.box(bucket, F, s1, s1 + t, -d, 0, y0, y1);
  B.box(bucket, F, s0, s1, -d, 0, y1, y1 + t);
  B.box(bucket, F, s0, s1, -d, 0, y0 - t, y0);
}

// The foot of the lowest floor whose windows clear the ground along a wall (`hi`): the floors' feet lie a STOREY apart
// under the part's line
const firstFloor = (line, hi) => line - Math.floor((line - hi + WIN.lo) / STOREY) * STOREY;

// Does the wall a → b stand against another part of the house (a point a little out of its middle inside one)?
function inner(F) {
  const [x, z] = onWall(F, F.len / 2, 0.3);
  return partAt(x, z) !== null;
}

// The copper edge round a roof of the shop wing (on the wall's frame, its top in the roofs' bucket for the snow)
const copperEdge = (B, F, top, s0 = -0.06, s1 = F.len + 0.06) => B.box('trim', F, s0, s1, -0.1, 0.1, top - 0.16, top + 0.1, C.copper, { top: 'roof' });

// A volume: its walls from the base up to its roof, the roof over them. The block: old rose up to the shop's roof (the
// bakery's front there), the floors' windows over it, the frieze's zone closed; the shop wing's parts in old rose with
// their fronts; the garage block white, its windows over the highest ground along each wall
function buildPart(B, p) {
  const ring = outwardRing(p.ring), base = WEBER.base;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    const front = frontOn(a, b);
    if (p.id === 'block') {
      const back = facesBack(F), bucket = back ? 'white' : 'pink';
      if (front) buildShopFront(B, F, front, ROOF);
      else plaster(B, 'rose', F, p.line, 0, F.len, base, ROOF, false);
      for (const st of wallStretches(a, b)) plaster(B, bucket, F, p.line, st.from, st.to, ROOF, p.line, st.windows, { arched: back, k: st.k, one: st.one });
      plaster(B, bucket, F, p.line, 0, F.len, p.line, p.top, false);
      // (a copper flashing where the pink wall stands on the shop's roof)
      if (F.len > 0.3) B.box('trim', F, 0, F.len, 0, 0.12, ROOF - 0.1, ROOF + 0.05, C.copper, { top: 'roof' });
      continue;
    }
    if (p.skin === 'rose') {
      if (front) buildShopFront(B, F, front, p.top);
      else plaster(B, 'rose', F, p.line, 0, F.len, base, p.top, false);
      if (F.len > 0.3 && !inner(F)) copperEdge(B, F, p.top);
      continue;
    }
    const hi = groundAlong(F) + 0.25;
    for (const st of wallStretches(a, b)) {
      const from = st.windows ? Math.min(firstFloor(p.line, hi), p.line) : p.line;
      plaster(B, p.skin, F, p.line, st.from, st.to, base, from, false);
      plaster(B, p.skin, F, p.line, st.from, st.to, from, p.line, st.windows);
      plaster(B, p.skin, F, p.line, st.from, st.to, p.line, p.top, false);
    }
    if (F.len > 0.3 && !inner(F)) B.box('trim', F, 0, F.len, -0.25, 0.04, p.top - 0.02, p.top + 0.12, C.coping, { top: 'roof' });
  }
  flatRoof(B, ring, p.top);
}

// A shop front up to `top`: the grey stone plinth, the openings with their dark-bronze frames and glazing, the doors,
// old rose between and over them; the lamps, the lettering, the screen and the round sign where the front has them
function buildShopFront(B, F, front, top) {
  const base = WEBER.base, { hi, lo } = groundRange(F);
  const foot = hi + (front.foot ?? 0.45), y1 = front.y1;
  const plinth = hi + 0.45;
  plaster(B, 'rose', F, 0, 0, F.len, base, foot, false);
  plaster(B, 'rose', F, 0, 0, F.len, y1, top, false);
  let at = 0;
  for (const [s0, s1] of front.openings) {
    plaster(B, 'rose', F, 0, at, s0, foot, y1, false);
    // (the glazing set 0.12 m back, its reveals in old rose)
    glass(B, F, s0, s1, foot, y1, -0.12);
    reveals(B, 'rose', F, s0, s1, foot, y1, 0.12);
    frame(B, F, s0, s1, foot, y1, 0.07, 0, 0.02, C.bronze);
    at = s1;
  }
  plaster(B, 'rose', F, 0, at, F.len, foot, y1, false);
  B.box('trim', F, -0.02, F.len + 0.02, 0, 0.04, lo - 0.3, plinth, C.stone);
  // the doors: a dark-bronze leaf frame in the glazing, a bar handle
  const doors = front.doors || (front.door !== undefined ? [[front.door, front.doorHalf]] : []);
  for (const [s, d] of doors) {
    const t = Math.min(y1, foot + 2.5);
    frame(B, F, s - d + 0.07, s + d - 0.07, foot, t - 0.07, 0.07, -0.1, -0.05, C.bronze);
    B.box('trim', F, s - d * 0.3, s - d * 0.3 + 0.04, -0.1, -0.03, foot + 0.8, foot + 1.6, C.black);
  }
  for (const [s, y] of front.lamps || []) B.box('trim', F, s - 0.09, s + 0.09, 0, 0.16, y - 0.12, y + 0.12, C.black);
  if (front.letters) {
    const [s0, s1, l0, l1] = front.letters;
    B.decal(F, s0, s1, 0.07, l0, l1, 'wing');
  }
  if (front.screen) {
    const [s0, s1, l0, l1] = front.screen;
    B.box('trim', F, s0, s1, 0, 0.08, l0, l1, C.black);
    B.decal(F, s0, s1, 0.085, l0, l1, 'screen');
  }
  if (front.sign !== undefined) {
    // the round sign on a black bracket, square to the wall, drawn on both faces
    const s = front.sign, r = 0.36, cy = y1 + 0.15 - r;
    B.box('trim', F, s - 0.02, s + 0.02, 0, 1.0, y1 + 0.12, y1 + 0.17, C.black);
    const p = onWall(F, s, 0.2), q = onWall(F, s, 0.2 + 2 * r);
    for (const [A, Bq] of [[p, q], [q, p]]) B.decal(wallFrame(A, Bq), 0, 2 * r, 0.012, cy - r, cy + r, 'sign');
  }
}

// The block's dressings: the dark eave round its roof, the frieze and the corner bands on its pink walls
function buildBlockTrim(B) {
  const p = WEBER.parts.find((q) => q.id === 'block'), ring = outwardRing(p.ring), n = ring.length;
  const frames = ring.map((a, i) => wallFrame(a, ring[(i + 1) % n]));
  const E = WEBER.eave, Fz = WEBER.frieze, W = WEBER.band;
  for (let i = 0; i < n; i++) {
    const F = frames[i], prev = frames[(i + n - 1) % n], next = frames[(i + 1) % n];
    if (F.len < 0.3) continue;
    // (a corner is outer where the next wall turns away from this one's outside)
    const outerStart = prev.u[0] * F.n[0] + prev.u[1] * F.n[1] > 0.3;
    const outerEnd = next.u[0] * F.n[0] + next.u[1] * F.n[1] < -0.3;
    // the eave: a dark board round the roof, out over the walls, reaching past the outer corners, its soffit
    const s0 = outerStart ? -E.out : 0, s1 = F.len + (outerEnd ? E.out : 0);
    B.box('trim', F, s0, s1, 0, E.out, E.y0, E.y1, C.eave, { top: 'roof' });
    B.box('trim', F, s0, s1, E.out - 0.04, E.out, E.y0 - 0.12, E.y0, C.soffit);
    if (facesBack(F) || F.len < 1.5) continue;
    // the frieze, in stretches about as long as the cell's, filling the wall
    const k = Math.max(1, Math.round(F.len / FRIEZE)), w = F.len / k;
    for (let j = 0; j < k; j++) B.decal(F, j * w, (j + 1) * w, 0.03, Fz.y0, Fz.y1, 'frieze');
    // the corner bands, from the shop's roof up to the frieze
    const m = Math.max(1, Math.round((Fz.y0 - ROOF) / BAND)), h = (Fz.y0 - ROOF) / m;
    for (const [at, sA] of [[outerStart, 0], [outerEnd, F.len - W]]) {
      if (!at) continue;
      for (let j = 0; j < m; j++) B.decal(F, sA, sA + W, 0.03, ROOF + j * h, ROOF + (j + 1) * h, 'band');
    }
  }
  const L = WEBER.lettering;
  B.decal(wallFrame(L.a, L.b), L.s0, L.s1, 0.05, L.y0, L.y1, 'house');
}

// The loggias at the back: the timber strip at the west end, white posts up to the eave, a white slab and a dark timber
// parapet at the second and third floors, light louvres before the first floor's west half
function buildLoggias(B) {
  const Lg = WEBER.loggias, F = wallFrame(Lg.a, Lg.b), top = WEBER.eave.y0, block = WEBER.parts.find((q) => q.id === 'block');
  B.box('trim', F, -1.2, Lg.strip, 0, 0.08, ROOF, top, C.timber);
  const n = Math.max(1, Math.round((Lg.to - Lg.from) / 2.4)), w = (Lg.to - Lg.from) / n;
  for (let i = 0; i <= n; i++) {
    const s = Lg.from + i * w;
    B.box('trim', F, s - 0.12, s + 0.12, 0, Lg.out, ROOF, top, C.post);
  }
  B.box('trim', F, Lg.from, Lg.to, 0, Lg.out, block.line, top, C.post);
  for (const y of Lg.floors) {
    B.box('trim', F, Lg.from, Lg.to, 0, Lg.out, y - 0.25, y + 0.05, C.slab);
    B.box('trim', F, Lg.from + 0.12, Lg.to - 0.12, Lg.out - 0.1, Lg.out - 0.04, y + 0.05, y + Lg.rail, C.timber);
    B.box('trim', F, Lg.from + 0.12, Lg.to - 0.12, Lg.out - 0.04, Lg.out - 0.02, y + Lg.rail * 0.5 - 0.02, y + Lg.rail * 0.5, [0.14, 0.09, 0.06]);
  }
  const [l0, l1] = Lg.louvres, f1 = Lg.floors[0] - STOREY;
  B.box('trim', F, l0 + 0.12, l1 - 0.12, 0.1, Lg.out - 0.05, f1 + 0.5, f1 + 3.1, C.larch);
}

// The shop wing's part before the block's front towards the lane: old rose, its three windows, the copper edge;
// returns its walls (for the colliders) and its heights
function buildAnnex(B) {
  const A = WEBER.annex, ring = outwardRing(annexRing()), L = WEBER.lettering;
  const block = wallFrame(L.a, L.b), walls = [];
  let low = Infinity;
  for (const [x, z] of ring) low = Math.min(low, groundHeight(x, z));
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    // (its back stands against the block)
    const o = (q) => (q[0] - block.a[0]) * block.n[0] + (q[1] - block.a[1]) * block.n[1];
    if (Math.abs(o(a)) < 0.05 && Math.abs(o(b)) < 0.05) continue;
    walls.push([a, b]);
    const isFront = Math.abs(F.u[0] * block.u[0] + F.u[1] * block.u[1]) > 0.9;
    if (isFront) {
      // (the windows given along the block's front, measured along this one)
      const along = (s) => { const [x, z] = onWall(block, s); return (x - F.a[0]) * F.u[0] + (z - F.a[1]) * F.u[1]; };
      const openings = A.windows.map(([s0, s1]) => [along(s0), along(s1)].sort((p, q) => p - q)).sort((p, q) => p[0] - q[0]);
      const lamps = openings.slice(0, -1).map(([, s1], j) => [(s1 + openings[j + 1][0]) / 2, -1.2]);
      buildShopFront(B, F, { openings, y1: 0.3, foot: 0.6, lamps }, ROOF);
    } else {
      plaster(B, 'rose', F, 0, 0, F.len, WEBER.base, ROOF, false);
      const { hi } = groundRange(F);
      B.box('trim', F, -0.02, F.len + 0.02, 0, 0.04, low - 0.3, hi + 0.45, C.stone);
    }
    copperEdge(B, F, ROOF);
  }
  flatRoof(B, ring, ROOF);
  return { walls, y0: low - 0.5, top: ROOF + 0.1 };
}

/**
 * Builds the house of the Bäckerei Weber into `scene`. Returns { group, colliders }: the walls of the shop wing's part
 * before the lane's front (it stands out of the surveyed outlines, whose walls are js/buildings.js'), at world heights
 * (baseY set, so liftColliders leaves them be).
 */
export function buildWeber(scene) {
  const root = new THREE.Group();
  root.name = 'Weber';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: ['pink', 'white', 'rose'], name: 'Weber' }), M = materials();
  for (const p of WEBER.parts) buildPart(B, p);
  buildBlockTrim(B);
  buildLoggias(B);
  const annex = buildAnnex(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);

  const colliders = [];
  for (const [a, b] of annex.walls) {
    const F = wallFrame(a, b), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, hx = F.len / 2, hz = 0.2;
    const cs = F.u[0], sn = -F.u[1]; // (the box's long axis in the world: (cs, −sn), js/buildings.js)
    const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
    colliders.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: annex.y0, minY: annex.y0, maxY: annex.top, obb: { cx, cz, hx, hz, cs, sn } });
  }
  return settled('weber', { group: root, colliders });
}
