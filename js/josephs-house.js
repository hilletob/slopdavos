import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, attribute, float, floor, fract, length, mix, smoothstep, step, uv, vec2, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, rectMask, twoTones, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import { JOSEPHS_HOUSE, floorsUnder, groundOutlines, loggiaAt, loggiaBays, onWall, outwardRing, pitchedPart, roofAt, roofTriangles, roofWalls, wallFrame } from './josephs-house-data.js';

export { JOSEPHS_HOUSE };

// The Hotel Joseph's House rebuilt by hand (js/josephs-house-data.js), standing in for its swissBUILDINGS3D volumes,
// which the streamed tiles drew as white blocks with the town houses' windows: the surveyed volumes in sand-yellow
// render on a grey plinth, the plinth an arcade of round arches along the south front over the terrace and closed or
// with small windows round the other sides; a window in a white surround in every bay of every storey; the loggias of
// the sun cure on the front recessed between tan pilasters, a slab and an iron railing at every floor, the centre's top
// floor arched under the band with the name; the west gable's oculus and three arched windows, its lantern on the
// ridge; the pitched roofs as surveyed in dark slate with two dormers on the west wing's front. Windows are drawn by
// the walls' materials from their uv (metres along the wall from its middle, metres up the storeys over the plinth).
// Five meshes: the walls, the loggias' back walls, the roofs, the trim (one vertex-coloured mesh) and the decals (one
// canvas atlas).

excludeBuildings(JOSEPHS_HOUSE.exclude);
// (the player's walls on the surveyed volumes' union, not on OSM's outline: js/landmarks.js)
SURVEYED_FOOTPRINTS.set(JOSEPHS_HOUSE.osm, groundOutlines());
// (its name is on the band over the centre, js/shops-data.js' hanging sign left out)
SHOP_EXCLUSIONS.add(JOSEPHS_HOUSE.osm);

const H = JOSEPHS_HOUSE;
const PT = H.plinthTop, S = H.storey, BAY = H.bay, WIN = H.win, BASE = H.base;
// v of a wall: metres up from the plinth's top (a storey's foot at every multiple of S); closed walls carry v − CLOSED,
// the arcade v + ARC, the loggias' arched storey v + CLOSED (all multiples of S: the phone's rows stay in step)
const CLOSED = 300 * S, ARC = 600 * S;
const LOGGIA_BAY = 3.0; // the loggias' bays in their uv (the walls' own bays stretched to it)

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const OCHRE = [0.48, 0.355, 0.16], CREAM = [0.6, 0.54, 0.38], WHITE = [0.6, 0.59, 0.55], STONE = [0.33, 0.32, 0.295];
const SLATE = [0.115, 0.12, 0.135];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof(SLATE, 0.8);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a lit band per floor at night, js/landmark-buildings.js SIMPLE_SKINS)
    M.walls = SIMPLE_SKINS.windowed([0.46, 0.35, 0.17], S, WIN.lo / S, WIN.hi / S, 0.9, 0.4, { bay: BAY, half: WIN.half });
    M.loggia = SIMPLE_SKINS.windowed([0.55, 0.49, 0.34], S, 0.16 / S, 2.6 / S, 0.9, 0.35, { bay: LOGGIA_BAY, half: 0.54 });
    return M;
  }
  const near = fade(120, 380), fine = fade(25, 80);
  const glow = nightGlow();
  const glassC = mix(vec3(0.02, 0.026, 0.032), vec3(0.075, 0.09, 0.105), worldNoise(0.07));
  const ochre = mix(vec3(0.43, 0.32, 0.14), vec3(...OCHRE).mul(1.06), worldNoise(0.3));
  const tone = twoTones([1.0, 0.74, 0.44], [1.0, 0.86, 0.66], 0.7);
  // The render: sand-yellow over the plinth's grey stone with its joints; a window per bay and storey in a white
  // surround with a sill and a head, a post and a transom; the plinth's small windows; the arcade's round arches, glazed
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
    const U = uv().x, V = uv().y, half = attribute('aHalf', 'float');
    const arc = step(1000, V), shut = step(V, -1000);
    const v = V.sub(arc.mul(ARC)).add(shut.mul(CLOSED));
    const plinth = step(v, 0);
    const bay = floor(U.div(BAY).add(0.5)), bu = U.sub(bay.mul(BAY));
    const storey = floor(v.div(S)), fv = v.sub(storey.mul(S));
    const fits = (w) => step(abs(bay.mul(BAY)).add(w + 0.35), half);
    // the storeys' windows
    const upper = float(1).sub(plinth).mul(fits(WIN.half));
    const frame = rectMask(bu, fv, WIN.half + 0.09, WIN.lo - 0.09, WIN.hi + 0.09).mul(upper);
    const pane = rectMask(bu, fv, WIN.half, WIN.lo, WIN.hi).mul(upper);
    const bars = smoothstep(0.04, 0.025, abs(bu)).max(smoothstep(0.035, 0.02, abs(fv.sub(WIN.hi - 0.62)))).mul(near);
    const sill = rectMask(bu, fv, WIN.half + 0.15, WIN.lo - 0.2, WIN.lo - 0.09).mul(upper).mul(near);
    const head = rectMask(bu, fv, WIN.half + 0.15, WIN.hi + 0.09, WIN.hi + 0.32).mul(upper).mul(near).mul(0.7);
    // the plinth's small windows (not on the arcade)
    const low = plinth.mul(float(1).sub(arc)).mul(fits(0.45));
    const pFrame = rectMask(bu, v, 0.5, -2.55, -0.95).mul(low), pPane = rectMask(bu, v, 0.42, -2.47, -1.03).mul(low);
    const pBars = smoothstep(0.035, 0.02, abs(bu)).mul(near);
    // the arcade: a round arch in every bay, its springing 1.55 m under the plinth's top
    const arch = (r) => rectMask(bu, v, r, -6, -1.55).max(smoothstep(r + 0.015, r - 0.015, length(vec2(bu, v.add(1.55)))).mul(step(-1.55, v)));
    const arcOpen = arc.mul(fits(1.0));
    const aFrame = arch(1.04).mul(arcOpen), aPane = arch(0.95).mul(arcOpen);
    const aBars = smoothstep(0.035, 0.02, abs(bu)).max(smoothstep(0.035, 0.02, abs(v.add(1.55)))).mul(near);
    // the stone's joints every 0.55 m
    const joint = smoothstep(0.03, 0.012, abs(fract(v.div(0.55).add(0.5)).sub(0.5)).mul(0.55)).mul(fine);
    const stone = mix(vec3(...STONE).mul(0.9), vec3(...STONE).mul(1.1), worldNoise(0.4)).mul(float(1).sub(joint.mul(0.3)));
    let c = mix(ochre, stone, plinth);
    c = mix(c, vec3(...WHITE), frame.max(sill).max(head));
    c = mix(c, glassC, pane.mul(float(1).sub(bars)));
    c = mix(c, vec3(...WHITE).mul(0.9), pFrame);
    c = mix(c, glassC, pPane.mul(float(1).sub(pBars)));
    c = mix(c, vec3(...WHITE), aFrame);
    const aGlass = aPane.mul(float(1).sub(aBars));
    c = mix(c, glassC, aGlass);
    m.colorNode = c;
    const shiny = pane.mul(float(1).sub(bars)).add(pPane.mul(float(1).sub(pBars))).add(aGlass);
    m.roughnessNode = mix(float(0.9), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.5);
    // (a hotel: rooms lit here and there in the evening, the arcade's halls dimly)
    const rooms = litWindow(bay, storey.add(half.mul(3.3)), 23, { share: 0.4, late: 0.1, tone }).mul(pane).mul(float(1).sub(bars));
    const halls = vec3(1.0, 0.8, 0.55).mul(aGlass.mul(0.35).add(litWindow(bay, half.mul(7.1), 41, { share: 0.25, late: 0.05, tone }).mul(pPane).x));
    m.emissiveNode = rooms.add(halls).mul(glow.mul(1.1));
    M.walls = m;
  }
  // The loggias' back walls: cream, darker under the slab over them, a French door in a white frame in every bay; on
  // the centre's top floor the face round the arches in the render, the loggia behind them in shade
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
    const U = uv().x, V = uv().y;
    const arched = step(1000, V), v = V.sub(arched.mul(CLOSED));
    const bay = floor(U.div(LOGGIA_BAY).add(0.5)), bu = U.sub(bay.mul(LOGGIA_BAY));
    const storey = floor(v.div(S)), fv = v.sub(storey.mul(S));
    const wall = mix(vec3(...CREAM).mul(0.92), vec3(...CREAM).mul(1.05), worldNoise(0.3)).mul(float(1).sub(smoothstep(2.6, 3.7, fv).mul(0.35)));
    const opening = (r) => rectMask(bu, fv, r, -1, 2.05).max(smoothstep(r + 0.015, r - 0.015, length(vec2(bu, fv.sub(2.05)))).mul(step(2.05, fv)));
    const face = arched.mul(float(1).sub(opening(1.2)));
    const rim = arched.mul(opening(1.32).sub(opening(1.2)));
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open: float(1).sub(face), half: 0.62, lo: 0.08, hi: 2.68 });
    const frame = sunk.win;
    const pane = sunk.rect(0.54, 0.16, 2.6).mul(float(1).sub(face));
    const bars = smoothstep(0.04, 0.025, abs(sunk.u)).max(smoothstep(0.035, 0.02, abs(sunk.v.sub(2.0)))).mul(near);
    let c = mix(wall, vec3(...WHITE), frame);
    const glass = pane.mul(float(1).sub(bars));
    c = mix(c, glassC, glass);
    c = c.mul(float(1).sub(arched.mul(0.4)));
    c = mix(c, ochre, face);
    c = mix(c, vec3(...WHITE), rim);
    sunk.finish(m, c);
    m.roughnessNode = mix(float(0.9), float(0.12), glass);
    m.metalnessNode = glass.mul(0.5);
    m.emissiveNode = litWindow(bay, storey.add(arched.mul(11)), 57, { share: 0.35, late: 0.08, tone }).mul(glass).mul(glow.mul(1.1));
    sunk.mirror(m, pane, bay);
    M.loggia = m;
  }
  return M;
}

// --- The name, the gable's windows and the railings: one canvas atlas ----------------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  name: [0, 0, 1024, 128],
  oculus: [0, 132, 256, 256],
  triple: [260, 132, 512, 380],
  rail: [776, 132, 248, 82]
};

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  const white = '#f2eee2', glass = '#1d2328', iron = '#22201e';
  // The name in gilt serif capitals on the band, a thin dark line round it
  cell('name', (w, h) => {
    g.strokeStyle = 'rgba(70, 58, 40, 0.85)'; g.lineWidth = 4; g.strokeRect(6, 8, w - 12, h - 16);
    g.font = 'bold 82px Georgia, "Times New Roman", serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(60, 40, 15, 0.7)'; g.fillText("· JOSEPH'S-HAUS ·", w / 2 + 2, h / 2 + 5, w - 60);
    g.fillStyle = '#d6a842'; g.fillText("· JOSEPH'S-HAUS ·", w / 2, h / 2 + 3, w - 60);
  });
  // The oculus: a round window in a white ring, a rose of eight spokes round a small ring
  cell('oculus', (w, h) => {
    const cx = w / 2, cy = h / 2, r = w / 2 - 4;
    g.fillStyle = white; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = glass; g.beginPath(); g.arc(cx, cy, r * 0.82, 0, Math.PI * 2); g.fill();
    g.strokeStyle = white; g.lineWidth = 9;
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.28, cy + Math.sin(a) * r * 0.28); g.lineTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82); g.stroke(); }
    g.beginPath(); g.arc(cx, cy, r * 0.28, 0, Math.PI * 2); g.stroke();
  });
  // Three round-headed windows under the gable, the middle one taller, in white frames with a post and a transom
  cell('triple', (w, h) => {
    const win = (x, ww, top) => {
      const r = ww / 2, bottom = h - 6;
      const path = (inset) => { g.beginPath(); g.moveTo(x + inset, bottom - inset); g.lineTo(x + inset, top + r); g.arc(x + r, top + r, r - inset, Math.PI, 0); g.lineTo(x + ww - inset, bottom - inset); g.closePath(); };
      g.fillStyle = white; path(0); g.fill();
      g.fillStyle = glass; path(10); g.fill();
      g.fillStyle = white; g.fillRect(x + r - 4, top + 10, 8, bottom - top - 10); g.fillRect(x + 8, top + r + 6, ww - 16, 8);
    };
    win(20, 128, 70); win(192, 128, 6); win(364, 128, 70);
  });
  // A bay's iron railing: a rail top and bottom, bars between them (seen through)
  cell('rail', (w, h) => {
    g.fillStyle = iron;
    g.fillRect(0, 0, w, 7); g.fillRect(0, h - 9, w, 7); g.fillRect(0, h * 0.62, w, 4);
    for (let x = 4; x < w; x += 9) g.fillRect(x, 0, 3, h - 2);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  white: WHITE, stone: [0.4, 0.39, 0.36], slab: [0.56, 0.54, 0.48], pilaster: [0.45, 0.29, 0.13], ochre: OCHRE, glass: [0.03, 0.04, 0.05],
  lantern: [0.2, 0.075, 0.04], louvre: [0.06, 0.03, 0.02], copper: [0.09, 0.14, 0.12], gilt: [0.55, 0.4, 0.12]
};

/** The highest ground along a wall, half a metre before it */
function groundAlong(F) {
  let hi = -Infinity;
  for (let s = 0; s <= F.len + 0.01; s += Math.max(0.5, F.len / Math.ceil(F.len / 2))) hi = Math.max(hi, groundHeight(...onWall(F, Math.min(s, F.len), 0.5)));
  return hi;
}

/** A piece of a wall from s0 to s1 along F, `o` m before it: from y0 up to y1 at s0 and y1b at s1; uv (uOf(s), vOf(y)) */
function piece(B, bucket, F, s0, s1, y0, y1, y1b, vOf, half, { o = 0, uOf = (s) => s - F.len / 2 } = {}) {
  if (Math.max(y1, y1b) - y0 < 0.01 || s1 - s0 < 0.01) return;
  const P = (s, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  const uv0 = [uOf(s0), vOf(y0)], uv1 = [uOf(s1), vOf(y0)], uvb = [uOf(s1), vOf(y1b)], uva = [uOf(s0), vOf(y1)];
  // (a gable's end coming down to the foot: a triangle; a quad with two corners on one point has no normal, and lit
  // black it showed as a hole)
  if (!half && y1 - y0 < 0.01) B.tri(bucket, P(s0, y0), P(s1, y0), P(s1, y1b), [uv0, uv1, uvb]);
  else if (!half && y1b - y0 < 0.01) B.tri(bucket, P(s0, y0), P(s1, y0), P(s0, y1), [uv0, uv1, uva]);
  else B.quad(bucket, P(s0, y0), P(s1, y0), P(s1, y1b), P(s0, y1), [uv0, uv1, uvb, uva], { half });
}
const V = { win: (y) => y - PT, shut: (y) => y - PT - CLOSED, arc: (y) => y - PT + ARC, arched: (y) => y - PT + CLOSED };

/** A triangle or quad (points [x, y, z]) turned to face `out` ([x, y, z]) */
function facing(B, bucket, pts, out, colour = null) {
  const [a, b, c] = pts;
  const n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
  const p = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? [...pts].reverse() : pts;
  const uvs = p.map((q) => [q[0], q[2]]);
  if (p.length === 3) B.tri(bucket, p[0], p[1], p[2], uvs, { colour });
  else B.quad(bucket, p[0], p[1], p[2], p[3], uvs, { colour });
}

// The plinth under a wall (`mode`: the arcade, small windows or closed; uv along its chain), a stone cornice on it
function plinth(B, F, mode, half, uOf) {
  piece(B, 'walls', F, 0, F.len, BASE, PT, PT, V[mode], mode === 'shut' ? 0 : half, { uOf });
  if (F.len > 0.6) B.box('trim', F, 0, F.len, 0, 0.12, PT - 0.2, PT + 0.04, C.stone);
}

const nearP = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
const turn = (w, x) => { const F = wallFrame(w.a, w.b), G = wallFrame(x.a, x.b); return Math.acos(Math.min(1, F.u[0] * G.u[0] + F.u[1] * G.u[1])); };
/** Walls ({ a, b, ya, yb, closed }) linked into chains running on round a corner of less than 25° (a gable's two
 *  slopes, a round stair tower): one wall each for the windows' bays */
function chainsOf(walls) {
  const used = new Set(), out = [];
  const link = (w, x) => x.closed === w.closed && turn(w, x) < 0.44;
  for (const w of walls) {
    if (used.has(w)) continue;
    used.add(w);
    const chain = [w];
    for (let x; (x = walls.find((q) => !used.has(q) && nearP(q.a, chain.at(-1).b) && link(chain.at(-1), q)));) { used.add(x); chain.push(x); }
    for (let x; (x = walls.find((q) => !used.has(q) && nearP(q.b, chain[0].a) && link(q, chain[0])));) { used.add(x); chain.unshift(x); }
    out.push(chain);
  }
  return out;
}

// A chain of walls from the base up to ya at each one's left end and yb at its right (a gable's slopes between): the
// plinth (the arcade on the front over the terrace, small windows where the ground lies low, else closed), the
// storeys whose windows fit under its lowest top and over its highest ground, closed above them; the cornice under a
// level top
function buildChain(B, chain) {
  const frames = chain.map((w) => wallFrame(w.a, w.b));
  const L = frames.reduce((n, F) => n + F.len, 0), half = L / 2;
  const top = Math.min(...chain.flatMap((w) => [w.ya, w.yb])), short = chain[0].closed || L < 3.2;
  const hi = Math.max(...frames.map(groundAlong));
  // (the front: facing the terrace, south to south-west or south-east, on the average)
  const nx = frames.reduce((n, F) => n + F.n[0] * F.len, 0) / L, nz = frames.reduce((n, F) => n + F.n[1] * F.len, 0) / L;
  const front = nz > 0.35 && nx > -0.5;
  const mode = !short && front && hi <= 28.5 ? 'arc' : !short && hi <= PT - 2.7 ? 'win' : 'shut';
  let j = 0;
  while (PT + j * S + WIN.lo < hi + 0.3) j++;
  const y0 = PT + j * S, y1 = Math.min(top, PT + floorsUnder(top) * S);
  let off = 0;
  chain.forEach((w, i) => {
    const F = frames[i], o = off, uOf = (s) => o + s - half;
    plinth(B, F, mode, half, uOf);
    if (!short && y1 > y0 + 1) {
      piece(B, 'walls', F, 0, F.len, PT, y0, y0, V.shut, 0, { uOf });
      piece(B, 'walls', F, 0, F.len, y0, y1, y1, V.win, half, { uOf });
      piece(B, 'walls', F, 0, F.len, y1, w.ya, w.yb, V.shut, 0, { uOf });
    } else piece(B, 'walls', F, 0, F.len, PT, w.ya, w.yb, V.shut, 0, { uOf });
    if (Math.abs(w.ya - w.yb) < 0.2 && F.len > 0.6) B.box('trim', F, 0, F.len, 0, 0.28, Math.min(w.ya, w.yb) - 0.38, Math.min(w.ya, w.yb), C.white);
    off += F.len;
  });
}

// A wall with loggias (js/josephs-house-data.js loggias): the plinth, the loggias recessed between pilasters with a
// slab and a railing at every floor, the arched storey, the band to the roof
function buildLoggiaWall(B, F, L, top) {
  plinth(B, F, groundAlong(F) <= 28.5 ? 'arc' : 'shut', F.len / 2, (s) => s - F.len / 2);
  const D = H.depth, { n, w } = loggiaBays(F.len), shift = n % 2 ? 0 : LOGGIA_BAY / 2;
  const uOf = (s) => (s - F.len / 2) * (LOGGIA_BAY / w) + shift;
  const yL = PT + L.floors * S;
  piece(B, 'loggia', F, 0, F.len, PT, yL, yL, V.win, F.len / 2, { o: -D, uOf });
  for (let k = 0; k <= n; k++) {
    const s = k * w, s0 = k === 0 ? 0 : k === n ? F.len - 0.4 : s - 0.2;
    B.box('trim', F, s0, s0 + 0.4, -D, 0.06, PT, yL, C.pilaster);
  }
  const rails = (y, o) => { for (let k = 0; k < n; k++) B.decal(F, k * w + 0.2, (k + 1) * w - 0.2, o, y + 0.04, y + 1.06, 'rail'); };
  for (let f = 0; f < L.floors; f++) {
    const y = PT + f * S;
    B.box('trim', F, 0, F.len, -D, 0.1, y - 0.22, y, C.slab);
    rails(y, -0.05);
  }
  B.box('trim', F, 0, F.len, -D, 0.1, yL - 0.26, yL, C.slab);
  let y = yL;
  if (L.arched) {
    piece(B, 'loggia', F, 0, F.len, yL, yL + S, yL + S, V.arched, F.len / 2, { uOf });
    rails(yL, 0.03);
    y = yL + S;
  }
  piece(B, 'walls', F, 0, F.len, y, top, top, V.shut, 0);
  B.box('trim', F, 0, F.len, 0, 0.28, top - 0.38, top, C.white);
  if (L.arched) B.box('trim', F, 0, F.len, 0, 0.16, y - 0.06, y + 0.12, C.white);
}

// A flat-roofed volume: its walls (the loggias' where the front has them), the roof over them
function buildFlat(B, part) {
  const ring = outwardRing(part.ring), walls = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    const L = loggiaAt(a, b);
    if (L && L.part === part.id) buildLoggiaWall(B, F, L, part.top);
    else walls.push({ a, b, ya: part.top, yb: part.top, closed: false });
  }
  for (const chain of chainsOf(walls)) buildChain(B, chain);
  flatRoof(B, ring, part.top);
}

// A volume under a pitched roof: the walls under its outer edges, the roof's triangles as surveyed
function buildPitched(B, part) {
  const walls = roofWalls(part).map((w) => {
    const F = wallFrame(w.a, w.b);
    return { ...w, closed: !!part.closed && F.n[0] * part.closed[0] + F.n[1] * part.closed[1] > 0.9 };
  });
  for (const chain of chainsOf(walls)) buildChain(B, chain);
  for (const t of roofTriangles(part)) facing(B, 'roof', [[t[0], t[1], t[2]], [t[3], t[4], t[5]], [t[6], t[7], t[8]]], [0, 1, 0]);
}

// The west gable: the oculus and the three arched windows, white boards along its slopes; the lantern on the ridge
function buildGable(B) {
  const G = H.gable, F = wallFrame(G.a, G.b), part = pitchedPart('west-gable');
  const o = G.oculus, t = G.triple;
  B.decal(F, G.s - o.r, G.s + o.r, 0.06, o.y - o.r, o.y + o.r, 'oculus');
  B.decal(F, G.s - t.w / 2, G.s + t.w / 2, 0.06, t.y0, t.y1, 'triple');
  // the boards along the slopes (the roof's height at the gable's ends and peak)
  const ya = roofAt(part, ...onWall(F, 0.05, -0.05)) ?? 47.0, yp = roofAt(part, ...onWall(F, G.s, -0.05)) ?? 52.1, yb = roofAt(part, ...onWall(F, F.len - 0.05, -0.05)) ?? 48.1;
  const P = (s, y, out) => { const [x, z] = onWall(F, s, out); return [x, y, z]; };
  const n3 = [F.n[0], 0, F.n[1]];
  for (const [s0, y0, s1, y1] of [[0, ya, G.s, yp], [G.s, yp, F.len, yb]]) {
    facing(B, 'trim', [P(s0, y0 - 0.42, 0.12), P(s1, y1 - 0.42, 0.12), P(s1, y1 + 0.04, 0.12), P(s0, y0 + 0.04, 0.12)], n3, C.white);
    facing(B, 'trim', [P(s0, y0 + 0.04, 0), P(s1, y1 + 0.04, 0), P(s1, y1 + 0.04, 0.12), P(s0, y0 + 0.04, 0.12)], [0, 1, 0], C.white);
  }
  // The lantern: a square body with louvres on its four sides, a cornice, a copper cap, the finial with its ball
  const Lt = H.lantern, h = Lt.side / 2, Lf = { a: [Lt.x, Lt.z], u: F.u, n: F.n };
  B.box('trim', Lf, -h, h, -h, h, Lt.y0, Lt.y1, C.lantern);
  for (const [s0, s1, o0, o1] of [[-0.36, 0.36, h, h + 0.03], [-0.36, 0.36, -h - 0.03, -h], [h, h + 0.03, -0.36, 0.36], [-h - 0.03, -h, -0.36, 0.36]]) B.box('trim', Lf, s0, s1, o0, o1, Lt.y0 + 0.9, Lt.y1 - 0.35, C.louvre);
  B.box('trim', Lf, -h - 0.12, h + 0.12, -h - 0.12, h + 0.12, Lt.y1, Lt.y1 + 0.18, C.white);
  const y0 = Lt.y1 + 0.18, apex = y0 + Lt.cap, r = h + 0.12;
  const Q = (s, o, y) => { const [x, z] = onWall(Lf, s, o); return [x, y, z]; };
  const corners = [[-r, -r], [r, -r], [r, r], [-r, r]];
  for (let i = 0; i < 4; i++) {
    const [s0, o0] = corners[i], [s1, o1] = corners[(i + 1) % 4];
    const mid = onWall(Lf, (s0 + s1) / 2, (o0 + o1) / 2);
    facing(B, 'trim', [Q(s0, o0, y0), Q(s1, o1, y0), Q(0, 0, apex)], [mid[0] - Lt.x, 0.5, mid[1] - Lt.z], C.copper);
  }
  B.box('trim', Lf, -0.04, 0.04, -0.04, 0.04, apex - 0.2, apex + Lt.finial, C.gilt);
  B.box('trim', Lf, -0.13, 0.13, -0.13, 0.13, apex + 0.45, apex + 0.71, C.gilt);
}

// The dormers on the west wing's front slope: a box with a window, a little pitched roof
function buildDormers(B) {
  const D = H.dormers, F = wallFrame(D.a, D.b), part = pitchedPart('west-wing');
  const P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  const n3 = [F.n[0], 0, F.n[1]];
  for (const s of D.s) {
    const yF = roofAt(part, ...onWall(F, s, -D.back)) ?? 47.9;
    const o1 = -D.back, o0 = o1 - D.depth, hw = D.half, yE = yF + D.h, yR = yE + 0.55;
    B.box('trim', F, s - hw, s + hw, o0, o1, yF - 0.4, yE, C.ochre);
    B.box('trim', F, s - 0.46, s + 0.46, o1, o1 + 0.04, yF + 0.2, yF + 1.32, C.white);
    B.box('trim', F, s - 0.38, s + 0.38, o1 + 0.04, o1 + 0.06, yF + 0.28, yF + 1.24, C.glass);
    B.box('trim', F, s - 0.03, s + 0.03, o1 + 0.06, o1 + 0.07, yF + 0.28, yF + 1.24, C.white);
    facing(B, 'trim', [P(s - hw, o1, yE), P(s + hw, o1, yE), P(s, o1, yR - 0.06)], n3, C.ochre);
    const of = o1 + 0.2;
    for (const side of [-1, 1]) facing(B, 'roof', [P(s + side * (hw + 0.14), of, yE - 0.08), P(s, of, yR), P(s, o0, yR), P(s + side * (hw + 0.14), o0, yE - 0.08)], [0, 1, 0]);
  }
}

/**
 * Builds the Hotel Joseph's House into `scene`. Returns { group, colliders } (no colliders of its own: its walls are
 * js/buildings.js' on the surveyed outlines, js/landmarks.js SURVEYED_FOOTPRINTS).
 */
export function buildJosephsHouse(scene) {
  const root = new THREE.Group();
  root.name = "Hotel Joseph's House";
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: ['walls', 'loggia'], name: "Joseph's House" }), M = materials();
  for (const part of H.flat) buildFlat(B, part);
  for (const part of H.pitched) buildPitched(B, part);
  buildGable(B);
  buildDormers(B);
  const N = H.name, F = wallFrame(N.a, N.b);
  B.decal(F, (F.len - N.w) / 2, (F.len + N.w) / 2, 0.04, N.y0, N.y1, 'name');
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('josephs-house', { group: root, colliders: [] });
}
