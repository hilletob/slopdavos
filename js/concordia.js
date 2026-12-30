import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, floor, fract, hash, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import { CONCORDIA, frontFrame, frontOf, groundOutlines, isEven, onWall, outwardRing, part, roofRings, wallFrame, windowBand } from './concordia-data.js';

export { CONCORDIA };

// The Hotel Concordia rebuilt by hand (js/concordia-data.js), standing in for its swissBUILDINGS3D volume, which the
// streamed tiles drew as one white block with the town houses' windows: the Belle-Epoque hotel in salmon-pink roughcast,
// a window in a white surround with a little crest over it and a dark brown sash in every bay of every floor (drawn by
// the wall's material from its uv: metres along the wall from its middle, metres up the floors' grid), four to a floor
// on the west front; the light blue-grey pilasters at the corners, the white frieze with its blue pennants under the
// dark timber eaves, the shallow hipped roof with its flat top; "HOTEL CONCORDIA" between stars on a white band over
// the first floor, the entrance under its canopy; the three floors of timber balconies across the south face on their
// posts, glazed at the west end, over the glazed ground floor; the low wing round the north and east and the annex at
// the south-east corner in the same pink. Five meshes: the walls, the roofs, the glass, the trim (one vertex-coloured
// mesh) and the lettering, pilasters, frieze, balusters and door (one canvas atlas). The hotel's hanging sign
// (js/shops.js) gives way to its own lettering.

excludeBuildings([CONCORDIA.exclude]);
SHOP_EXCLUSIONS.add(CONCORDIA.osm);
// (the player's walls on the surveyed volumes, not on OSM's outline, which stands up to 1.6 m off them: js/landmarks.js)
SURVEYED_FOOTPRINTS.set(CONCORDIA.osm, groundOutlines());

const BAY = CONCORDIA.bay, STOREY = CONCORDIA.storey, WIN = CONCORDIA.win;
// v of a wall: metres up the floors' grid, a floor's foot at every multiple of STOREY (the grid's line at 40 of them);
// closed walls carry v − CLOSED
const UP = 40 * STOREY;
const CLOSED = 300 * STOREY;

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const PINK = [0.5, 0.3, 0.25], SASH = [0.075, 0.042, 0.024], SURROUND = [0.6, 0.6, 0.57], ROOF = [0.17, 0.155, 0.13];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof(ROOF, 0.9);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a lit band per floor at night, js/landmark-buildings.js SIMPLE_SKINS)
    M.plaster = SIMPLE_SKINS.windowed([0.47, 0.3, 0.26], STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.9, 0.35, { bay: BAY, half: WIN.half });
    M.glass = SIMPLE_SKINS.glow([0.1, 0.11, 0.11], 0.1, 0.8, [1.0, 0.82, 0.6], 0.4);
    return M;
  }
  const near = fade(140, 420), fine = fade(25, 80);
  const glow = nightGlow();
  // Pink roughcast with a window per bay and floor: a white surround with a crest over it, a dark brown sash with a post
  // and a transom, a curtain drawn in some
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
    const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: WIN.half });
    const surround = rect(WIN.half + 0.14, WIN.lo - 0.16, WIN.hi + 0.12).max(rect(WIN.half + 0.22, WIN.hi + 0.12, WIN.hi + 0.22))
      .max(rect(0.2, WIN.hi + 0.22, WIN.hi + 0.34)).mul(open);
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: WIN.half, lo: WIN.lo, hi: WIN.hi });
    const sash = sunk.win;
    const bars = smoothstep(0.04, 0.025, abs(sunk.u)).max(smoothstep(0.04, 0.025, abs(sunk.v.sub(WIN.hi - 0.55))));
    const pane = sunk.rect(WIN.half - 0.07, WIN.lo + 0.07, WIN.hi - 0.07).mul(float(1).sub(bars.mul(near))).mul(open);
    // the roughcast: a mottle of the pink, a shade darker under the sills and at the foot of a floor
    const stain = rect(WIN.half, WIN.lo - 0.8, WIN.lo - 0.16, 0.2).mul(open).mul(0.06);
    const wall = mix(vec3(...PINK).mul(0.9), vec3(...PINK).mul(1.06), worldNoise(0.35)).mul(float(1).sub(stain))
      .mul(float(1).sub(smoothstep(0.03, 0.012, fv).mul(fine).mul(0.05)));
    const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(half.mul(13.1)));
    // (net curtains, both sides drawn in some)
    const drawn = step(0.55, id).mul(smoothstep(WIN.half - 0.3, WIN.half - 0.22, abs(bu)).max(step(0.85, id)));
    const curtain = drawn.mul(pane).mul(near);
    const glassC = mix(vec3(0.02, 0.026, 0.03), vec3(0.07, 0.085, 0.1), worldNoise(0.07));
    let c = mix(wall, vec3(...SURROUND), surround.mul(near.mul(0.6).add(0.4)));
    c = mix(c, vec3(...SASH), sash);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.5, 0.48, 0.44), curtain.mul(0.85));
    sunk.finish(m, c);
    const shiny = pane.mul(float(1).sub(curtain));
    m.roughnessNode = mix(float(0.95), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.55);
    // (a hotel: rooms lit here and there in the evening, fewer towards midnight)
    m.emissiveNode = litWindow(bay, storey.add(half.mul(3.3)), 57, { share: 0.4, late: 0.1, tone: twoTones([1.0, 0.74, 0.46], [1.0, 0.86, 0.66], 0.7) })
      .mul(pane).mul(mix(float(1), float(0.6), curtain)).mul(glow.mul(1.1));
    sunk.mirror(m, shiny, id);
    M.plaster = m;
  }
  // The winter garden's and the loggias' glazing: dark brown timber posts every 1.2 m, a rail at 1.0 m, a faint glow
  // behind most of it at night
  {
    const U = uv().x, V = uv().y;
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.8 });
    const mu = abs(fract(U.div(1.2)).sub(0.5)), mv = abs(fract(V.div(1.0).add(0.5)).sub(0.5));
    const frame = smoothstep(0.43, 0.45, mu).max(smoothstep(0.46, 0.48, mv)).mul(near.mul(0.85).add(0.15));
    const paneId = hash(floor(U.div(1.2)).mul(13.1).add(floor(V.div(2.5)).mul(7.3)));
    m.colorNode = mix(mix(vec3(0.05, 0.06, 0.065), vec3(0.12, 0.13, 0.13), paneId), vec3(...SASH), frame);
    m.roughnessNode = mix(float(0.1), float(0.7), frame);
    m.metalnessNode = mix(float(0.8), float(0.05), frame);
    m.emissiveNode = vec3(1.0, 0.8, 0.56).mul(float(1).sub(frame)).mul(paneId.mul(0.5).add(0.25)).mul(glow.mul(0.35));
    M.glass = m;
  }
  return M;
}

// --- The name, the pilasters, the frieze, the balusters and the door: one canvas atlas ---------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  name: [0, 0, 1024, 104], // the white band with the name (12.4 × 1.25 m)
  frieze: [0, 110, 384, 244], // a unit of the frieze (2.4 × 1.52 m)
  rail: [392, 110, 384, 126], // the cut-board balusters (2.4 × 0.79 m)
  door: [784, 110, 112, 216], // the entrance's door (1.3 × 2.5 m)
  pilaster: [904, 110, 64, 267] // a storey of a corner pilaster (0.9 × 3.75 m)
};
const BLUE = '#9aa8cf', BLUE_DARK = '#7d8db8', WHITE = '#ece9e1', BROWN = '#3a2414';

/** A four-petalled rosette (the pilasters' stencil) */
function rosette(g, x, y, r) {
  g.fillStyle = WHITE;
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.5, r * 0.3, a, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = BLUE_DARK; g.beginPath(); g.arc(x, y, r * 0.18, 0, Math.PI * 2); g.fill();
}

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  // The name: dark serif capitals between three stars each side on a white band with a fine blue edge
  cell('name', (w, h) => {
    g.fillStyle = WHITE; g.fillRect(0, 0, w, h);
    g.strokeStyle = BLUE; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#4a4036';
    g.font = `bold ${Math.round(h * 0.56)}px Georgia, 'Times New Roman', serif`;
    g.fillText('HOTEL  CONCORDIA', w / 2, h * 0.54, w * 0.62);
    g.font = `${Math.round(h * 0.36)}px Georgia, 'Times New Roman', serif`;
    g.fillText('★ ★ ★', w * 0.1, h * 0.52);
    g.fillText('★ ★ ★', w * 0.9, h * 0.52);
  });
  // The frieze under the eaves: white, a dark line under the eaves, a wide and a narrow blue pennant (a chevron cut
  // into its foot) side by side
  cell('frieze', (w, h) => {
    g.fillStyle = WHITE; g.fillRect(0, 0, w, h);
    g.fillStyle = BROWN; g.fillRect(0, 0, w, h * 0.07);
    const pennant = (x0, x1) => {
      const y0 = h * 0.14, y1 = h * 0.84, m = (x0 + x1) / 2;
      g.fillStyle = BLUE;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y0); g.lineTo(x1, y1); g.lineTo(m, y1 - h * 0.2); g.lineTo(x0, y1); g.closePath(); g.fill();
      g.strokeStyle = BLUE_DARK; g.lineWidth = 3; g.stroke();
    };
    pennant(w * 0.04, w * 0.46);
    pennant(w * 0.54, w * 0.7);
    pennant(w * 0.78, w * 0.96);
    g.fillStyle = BLUE_DARK; g.fillRect(0, h * 0.93, w, h * 0.07);
  });
  // The balusters: flat boards with a waisted cut-out profile, gaps between them (transparent)
  cell('rail', (w, h) => {
    g.clearRect(0, 0, w, h);
    const n = 16, bw = w / n;
    for (let i = 0; i < n; i++) {
      const x0 = i * bw + bw * 0.12, x1 = (i + 1) * bw - bw * 0.12, m = (x0 + x1) / 2, q = (x1 - x0) / 2;
      g.fillStyle = i % 2 ? '#4a2c17' : '#43281a';
      g.beginPath();
      g.moveTo(m - q, 0); g.lineTo(m + q, 0);
      g.quadraticCurveTo(m + q * 0.35, h * 0.3, m + q, h * 0.5);
      g.quadraticCurveTo(m + q * 0.35, h * 0.72, m + q, h);
      g.lineTo(m - q, h);
      g.quadraticCurveTo(m - q * 0.35, h * 0.72, m - q, h * 0.5);
      g.quadraticCurveTo(m - q * 0.35, h * 0.3, m - q, 0);
      g.closePath(); g.fill();
    }
  });
  // The door: a glazed door in a dark frame, a fanlight over it
  cell('door', (w, h) => {
    g.fillStyle = '#2a1a10'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#26323a'; g.fillRect(w * 0.12, h * 0.22, w * 0.76, h * 0.72);
    g.fillStyle = '#3d4c55'; g.fillRect(w * 0.12, h * 0.05, w * 0.76, h * 0.13);
    g.fillStyle = '#8a6a3a'; g.fillRect(w * 0.7, h * 0.55, w * 0.1, h * 0.03);
  });
  // A storey of a pilaster: light blue-grey with a white edge, a tall panel, a rosette over it
  cell('pilaster', (w, h) => {
    g.fillStyle = BLUE; g.fillRect(0, 0, w, h);
    g.fillStyle = WHITE; g.fillRect(0, 0, w * 0.08, h); g.fillRect(w * 0.92, 0, w * 0.08, h);
    g.strokeStyle = WHITE; g.lineWidth = 3; g.strokeRect(w * 0.22, h * 0.3, w * 0.56, h * 0.62);
    g.fillStyle = BLUE_DARK; g.fillRect(w * 0.28, h * 0.33, w * 0.44, h * 0.56);
    rosette(g, w / 2, h * 0.15, w * 0.34);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  timber: [0.17, 0.085, 0.04], eaves: [0.07, 0.04, 0.022], cornice: [0.12, 0.07, 0.04], slab: [0.13, 0.07, 0.035],
  coping: [0.45, 0.43, 0.4], canopy: [0.08, 0.05, 0.03], step: [0.33, 0.32, 0.3], housing: [0.5, 0.48, 0.45], chimney: [0.3, 0.16, 0.1]
};

const at = (F, s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };

/** The highest ground along a wall, half a metre before it */
function groundAlong(F) {
  let hi = -Infinity;
  for (let s = 0; s <= F.len + 0.01; s += Math.max(0.5, F.len / Math.ceil(F.len / 2))) hi = Math.max(hi, groundHeight(...onWall(F, s, 0.5)));
  return hi;
}

/** A stretch of plaster from y0 to y1 over the whole wall, with windows (an even row split at its middle) or closed */
function plaster(B, F, y0, y1, windows, even) {
  if (y1 - y0 < 0.01) return;
  const mid = F.len / 2, v = (y) => y - CONCORDIA.line + UP - (windows ? 0 : CLOSED);
  if (windows && even) {
    // (half a bay out on each half: the bays' middles fall half a bay each side of the wall's middle)
    const o = BAY / 2, half = mid + o;
    B.quad('plaster', at(F, 0, y0), at(F, mid, y0), at(F, mid, y1), at(F, 0, y1), [[-mid - o, v(y0)], [-o, v(y0)], [-o, v(y1)], [-mid - o, v(y1)]], { half });
    B.quad('plaster', at(F, mid, y0), at(F, F.len, y0), at(F, F.len, y1), at(F, mid, y1), [[o, v(y0)], [mid + o, v(y0)], [mid + o, v(y1)], [o, v(y1)]], { half });
    return;
  }
  const half = windows && F.len >= 2.4 ? mid : 0;
  B.quad('plaster', at(F, 0, y0), at(F, F.len, y0), at(F, F.len, y1), at(F, 0, y1), [[-mid, v(y0)], [mid, v(y0)], [mid, v(y1)], [-mid, v(y1)]], { half });
}

/** Glass on a wall from y0 to y1 (uv in metres) */
function glass(B, F, y0, y1) {
  B.quad('glass', at(F, 0, y0), at(F, F.len, y0), at(F, F.len, y1), at(F, 0, y1), [[0, y0], [F.len, y0], [F.len, y1], [0, y1]]);
}

// A volume: its walls from the base up to its roof, windows over the highest ground along each wall (a closed plinth
// under them), the south face's glazed ground floor, the main block's frieze and cornice, a wing's coping and roof
function buildPart(B, p) {
  const R = outwardRing(p.ring), base = CONCORDIA.base, main = p.id === 'main';
  for (let i = 0; i < R.length; i++) {
    const a = R[i], b = R[(i + 1) % R.length], F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    const front = frontOf(a, b)?.key, even = isEven(a, b);
    const band = windowBand(p, groundAlong(F));
    if (main && front === 'south') {
      // the winter garden: glass from over the ground to the balconies' slab, the first floor's windows over it
      const g0 = Math.max(CONCORDIA.ground, groundAlong(F) + 0.3), g1 = CONCORDIA.garden.top;
      plaster(B, F, base, g0, false);
      glass(B, F, g0, g1);
      plaster(B, F, g1, band.to - 3 * CONCORDIA.storey, false);
      plaster(B, F, band.to - 3 * CONCORDIA.storey, band.to, true, even);
    } else {
      plaster(B, F, base, band.from, false);
      plaster(B, F, band.from, band.to, true, even);
    }
    plaster(B, F, band.to, p.top, false);
    if (main) {
      // the dark band over the ground floor; the frieze under the eaves, a unit about every 2.4 m
      B.box('trim', F, -0.02, F.len + 0.02, 0, 0.14, CONCORDIA.ground + 3.55, CONCORDIA.ground + 3.75, C.cornice);
      const n = Math.max(1, Math.round(F.len / CONCORDIA.frieze.unit));
      for (let k = 0; k < n; k++) B.decal(F, (k * F.len) / n, ((k + 1) * F.len) / n, 0.03, CONCORDIA.frieze.y0, p.top, 'frieze');
    } else B.box('trim', F, -0.05, F.len + 0.05, -0.25, 0.08, p.top - 0.15, p.top + 0.1, C.coping);
  }
  if (!main) flatRoof(B, R, p.top + 0.1);
}

/** A triangle of a roof, turned to face up */
function roofTri(B, a, b, c) {
  const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
  const t = up ? [a, b, c] : [a, c, b];
  B.tri('roof', t[0], t[1], t[2], t.map((q) => [q[0], q[2]]));
}

// The roof: the dark soffit under the eaves, the fascia round them, the hip up to the flat top, a housing and a
// chimney on it
function buildRoof(B) {
  const R = CONCORDIA.roof, { eaves, top } = roofRings();
  const E = outwardRing(eaves), T = outwardRing(top), y0 = R.eave, y1 = R.eave + R.fascia;
  // (the soffit: the eaves' ring at their foot, turned to face down)
  let s = E.map(([x, z]) => [x, y0, z]);
  if ((s[1][2] - s[0][2]) * (s[3][0] - s[0][0]) - (s[1][0] - s[0][0]) * (s[3][2] - s[0][2]) > 0) s = [s[0], s[3], s[2], s[1]];
  B.quad('trim', s[0], s[1], s[2], s[3], undefined, { colour: C.eaves });
  for (let i = 0; i < 4; i++) {
    const F = wallFrame(E[i], E[(i + 1) % 4]);
    B.box('trim', F, -0.06, F.len + 0.06, -0.14, 0, y0, y1, C.eaves);
    const a = E[i], b = E[(i + 1) % 4], c = T[(i + 1) % 4], d = T[i];
    roofTri(B, [a[0], y1, a[1]], [b[0], y1, b[1]], [c[0], R.top, c[1]]);
    roofTri(B, [a[0], y1, a[1]], [c[0], R.top, c[1]], [d[0], R.top, d[1]]);
  }
  flatRoof(B, T, R.top);
  // the housing on the flat top (north of its middle) and a chimney
  const W = frontFrame('south');
  const cx = T.reduce((t, q) => t + q[0], 0) / 4, cz = T.reduce((t, q) => t + q[1], 0) / 4;
  const H = { a: [cx - W.n[0] * 1.5, cz - W.n[1] * 1.5], u: W.u, n: W.n };
  B.box('trim', H, -1.0, 1.0, -1.6, 0, R.top - 0.1, R.top + 1.3, C.housing, { top: 'roof' });
  B.box('trim', H, 3.2, 3.8, 2.6, 3.2, R.top - 0.1, R.top + 1.1, C.chimney);
}

// The pilasters at the corners: a panel a storey from the first floor up to the frieze (over the wing's roof on the
// north front)
function buildPilasters(B) {
  const Pl = CONCORDIA.pilaster;
  for (const [key, end] of Pl.ends) {
    const F = frontFrame(key), s0 = end ? F.len - Pl.w : 0;
    for (let y = Pl.y0; y + STOREY <= Pl.y1 + 0.01; y += STOREY) {
      if (key === 'north' && y < part('north-wing').top) continue;
      B.decal(F, s0, s0 + Pl.w, 0.035, y, y + STOREY, 'pilaster');
    }
  }
}

// The west front's name and entrance: the band, the door, its canopy and step
function buildFront(B) {
  const F = frontFrame('west'), N = CONCORDIA.name, E = CONCORDIA.entrance, K = E.canopy, mid = F.len / 2, s = mid + E.s, y = CONCORDIA.ground;
  B.decal(F, N.s0, N.s1, 0.04, N.y0, N.y1, 'name');
  B.decal(F, s - E.w / 2, s + E.w / 2, 0.04, y, y + E.h, 'door');
  B.box('trim', F, s - K.half, s + K.half, 0, K.out, K.y, K.y + K.thick, C.canopy, { top: 'roof' });
  const g = groundHeight(...onWall(F, s, 0.5));
  B.box('trim', F, s - E.w / 2 - 0.3, s + E.w / 2 + 0.3, 0, E.step, Math.min(g, y) - 0.5, y, C.step);
}

// The balconies on the south face: a timber slab, the cut-board balusters between two rails, posts up to the next
// slab (the top ones to the eaves), the west end glazed
function buildBalconies(B) {
  const Bc = CONCORDIA.balconies, F = frontFrame('south'), o = Bc.out, s0 = Bc.from, s1 = Bc.to;
  const tops = [...Bc.floors.slice(1).map((y) => y - 0.2), CONCORDIA.roof.eave];
  Bc.floors.forEach((y, k) => {
    const yt = tops[k];
    B.box('trim', F, s0, s1, 0, o, y - 0.2, y, C.slab);
    B.box('trim', F, s0, s1, o - 0.1, o, y + Bc.rail - 0.08, y + Bc.rail, C.timber);
    B.box('trim', F, s0, s1, o - 0.08, o, y + 0.06, y + 0.14, C.timber);
    B.box('trim', F, s1 - 0.1, s1, 0, o, y + Bc.rail - 0.08, y + Bc.rail, C.timber);
    const n = Math.max(1, Math.round((s1 - s0) / 2.4));
    for (let j = 0; j < n; j++) B.decal(F, s0 + ((s1 - s0) * j) / n, s0 + ((s1 - s0) * (j + 1)) / n, o - 0.05, y + 0.14, y + Bc.rail - 0.08, 'rail');
    // (the rail's return at the east end, its outer face)
    const Fe = { a: onWall(F, s1, o), u: [-F.n[0], -F.n[1]], n: F.u, len: o };
    B.decal(Fe, 0, o, 0.01, y + 0.14, y + Bc.rail - 0.08, 'rail');
    const posts = Math.max(2, Math.round((s1 - s0) / 2.9) + 1);
    for (let j = 0; j < posts; j++) {
      const p = s0 + 0.08 + ((s1 - s0 - 0.16) * j) / (posts - 1);
      B.box('trim', F, p - 0.08, p + 0.08, o - 0.16, o, y, yt, C.timber);
    }
    // the glazed loggia at the west end: its front over the rail and its west side
    B.box('glass', F, s0 + 0.08, s0 + Bc.glazed, o - 0.2, o - 0.16, y + 0.14, yt);
    B.box('glass', F, s0, s0 + 0.04, 0, o - 0.16, y + 0.14, yt);
    B.box('trim', F, s0 + Bc.glazed - 0.06, s0 + Bc.glazed + 0.06, o - 0.22, o - 0.14, y, yt, C.timber);
  });
}

/**
 * Builds the Hotel Concordia into `scene`. Returns { group, colliders } (none of its own: the player's walls are the
 * surveyed outlines registered above, and nothing stands free of them at the player's height).
 */
export function buildConcordia(scene) {
  const root = new THREE.Group();
  root.name = 'Hotel Concordia';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: 'plaster', name: 'Hotel Concordia' }), M = materials();
  for (const p of CONCORDIA.parts) buildPart(B, p);
  buildRoof(B);
  buildPilasters(B);
  buildFront(B);
  buildBalconies(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('concordia', { group: root, colliders: [] });
}
