import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, floor, fract, hash, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { groundHeight } from './terrain.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, rectMask, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import {
  MOUNTAIN_PLAZA, coverAt, entranceFrame, faceKind, frontFrame, groundOutlines, isEntrance, isGlazed, onTower, onWall, outwardRing, roofSignFrame, topLine, wallBays,
  wallFrame
} from './mountain-plaza-data.js';

export { MOUNTAIN_PLAZA };

// The Mountain Plaza Hotel rebuilt by hand (js/mountain-plaza-data.js), standing in for its two swissBUILDINGS3D
// volumes, which the streamed tiles drew as white blocks with the town houses' windows: the two slabs with their
// balconies along the south and east faces (a grey parapet with a dark brown rail standing out of the face at every
// floor, behind it white-framed windows and panels of brown timber, drawn by the wall's material from its uv: metres
// along the wall from its middle, metres up the floors' grid), the west slab's two dark red storeys at its foot, the east
// slab's white stair tower, white fins where the faces step, timber at the roofs' edges; the north and west faces in
// white plaster with a window per bay; the pavilion between them: the hall with its glazed storey on the terrace, the
// link block, the front's two glazed storeys (the restaurant, the pool), the entrance under its canopy round the
// front's south-east corner with the name and the "MP" on the fascia, the stucco and lanterns under it, the flags on
// the roof over it; the boxes on the roofs and the name on its frame over the east slab. Six meshes: the balcony
// faces, the plaster, the glass, the roofs, the trim (one vertex-coloured mesh) and the lettering (one canvas atlas).
// The hotel's hanging sign (js/shops.js) gives way to its own lettering.

excludeBuildings(MOUNTAIN_PLAZA.exclude);
SHOP_EXCLUSIONS.add(MOUNTAIN_PLAZA.osm);
// (the player's walls on the surveyed volumes, the hotel's and the east slab's footprints: js/landmarks.js)
for (const [osm, rings] of groundOutlines()) SURVEYED_FOOTPRINTS.set(osm, rings);

const MP = MOUNTAIN_PLAZA, STOREY = MP.storey, BAY = MP.bay, WIN = MP.win, PANEL = MP.panel, PUN = MP.punched;
// v of a wall: metres up the floors' grid from the part's floor, plus UP (the balcony faces: from the first balcony
// floor, the storeys under it below UP); closed walls carry v − CLOSED
const UP = 20 * STOREY;
const CLOSED = 300 * STOREY;

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const PLASTER = [0.6, 0.595, 0.57], RED = [0.17, 0.045, 0.035], TIMBER = [0.28, 0.12, 0.05], FRAME = [0.58, 0.58, 0.56];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.27, 0.265, 0.255], 0.92);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a lit window per bay and floor at night, js/landmark-buildings.js SIMPLE_SKINS)
    M.balcony = SIMPLE_SKINS.windowed([0.3, 0.2, 0.15], STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.85, 0.4, { bay: BAY, half: WIN.half, at: WIN.at });
    M.plaster = SIMPLE_SKINS.windowed(PLASTER, STOREY, PUN.lo / STOREY, PUN.hi / STOREY, 0.9, 0.4, { bay: BAY, half: PUN.half });
    M.glass = SIMPLE_SKINS.glow([0.07, 0.085, 0.095], 0.1, 0.8, [1.0, 0.85, 0.65], 0.45);
    return M;
  }
  const U = uv().x;
  const near = fade(60, 260), fine = fade(8, 28);
  const glow = nightGlow();
  const glassC = mix(vec3(0.025, 0.03, 0.036), vec3(0.08, 0.095, 0.105), worldNoise(0.07));
  const tones = twoTones([1.0, 0.74, 0.46], [0.95, 0.88, 0.76], 0.7);
  // The balcony faces: behind the parapets (geometry, js below) the rooms' windows in white frames, a panel of brown
  // timber beside each, the recess shaded under the slab over it; the storeys under the first balcony floor (v < UP)
  // dark red with a window per bay
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.88, metalness: 0 });
    // (every bay of an open face carries its window and panel, those at the ends cut by the corners: the rooms run
    // to the faces' ends, where the next face or a fin stands)
    const { half, bay, bu, storey, fv, open } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: -1.4 });
    const balc = step(19.5, storey);
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu: bu.sub(WIN.at), fv: fv, open, half: WIN.half, lo: WIN.lo, hi: WIN.hi });
    const win = sunk.win;
    const pane = sunk.rect(WIN.half - 0.07, WIN.lo + 0.06, WIN.hi - 0.07).mul(open);
    const sash = smoothstep(0.035, 0.02, abs(bu.sub(WIN.at))).mul(fine);
    const panel = rectMask(bu.sub(PANEL.at), fv, PANEL.half, WIN.lo - 0.02, WIN.hi).mul(open).mul(balc);
    const boards = smoothstep(0.4, 0.47, abs(fract(U.div(0.14)).sub(0.5))).mul(fine);
    const timber = mix(vec3(...TIMBER).mul(0.85), vec3(...TIMBER).mul(1.15), hash(floor(U.div(0.14)).mul(17.3).add(storey.mul(5.1)))).mul(float(1).sub(boards.mul(0.35)));
    // the recess: white, shaded towards the slab over it; the parapet's colour under the windows (seen from afar)
    const shade = mix(float(1), float(0.62), smoothstep(STOREY - 0.9, STOREY - 0.05, fv)).mul(near).add(float(1).sub(near).mul(0.85));
    const recess = mix(vec3(...PLASTER).mul(0.82), vec3(0.36, 0.355, 0.345), step(fv, WIN.lo - 0.05)).mul(shade);
    const red = mix(vec3(...RED).mul(0.9), vec3(...RED).mul(1.1), worldNoise(0.4));
    let c = mix(red, recess, balc);
    c = mix(c, timber.mul(shade), panel);
    c = mix(c, vec3(...FRAME).mul(mix(float(1), shade, balc)), win);
    c = mix(c, glassC, pane.mul(float(1).sub(sash)));
    sunk.finish(m, c);
    const shiny = pane.mul(float(1).sub(sash));
    m.roughnessNode = mix(float(0.88), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.5);
    // (a hotel: rooms lit here and there in the evening, fewer towards midnight)
    m.emissiveNode = litWindow(bay, storey.add(half.mul(3.3)), 41, { share: 0.38, late: 0.1, tone: tones }).mul(shiny).mul(glow.mul(1.1));
    sunk.mirror(m, shiny, bay);
    M.balcony = m;
  }
  // The plaster walls: white, a window per bay and floor in a dark frame
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { half, bay, storey, open, bu, fv } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: PUN.half });
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: PUN.half, lo: PUN.lo, hi: PUN.hi });
    const win = sunk.win;
    const pane = sunk.rect(PUN.half - 0.06, PUN.lo + 0.06, PUN.hi - 0.06).mul(open);
    const wall = mix(vec3(...PLASTER).mul(0.93), vec3(...PLASTER).mul(1.04), worldNoise(0.3));
    let c = mix(wall, vec3(0.1, 0.065, 0.045), win);
    c = mix(c, glassC, pane);
    sunk.finish(m, c);
    m.roughnessNode = mix(float(0.92), float(0.12), pane);
    m.metalnessNode = pane.mul(0.5);
    m.emissiveNode = litWindow(bay, storey.add(half.mul(3.3)), 43, { share: 0.32, late: 0.08, tone: tones }).mul(pane).mul(glow);
    sunk.mirror(m, pane, bay);
    M.plaster = m;
  }
  // The pavilion's glazing: white frames every 1.5 m; at night a faint glow behind most panes, some lit (the
  // restaurant, the pool)
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.75 });
    const mu = abs(fract(U.div(1.5)).sub(0.5));
    const frame = smoothstep(0.44, 0.465, mu).mul(near.mul(0.85).add(0.15));
    const paneId = hash(floor(U.div(1.5)).mul(13.1).add(floor(uv().y.div(2.85)).mul(7.3)));
    m.colorNode = mix(mix(glassC, vec3(0.12, 0.14, 0.15), paneId.mul(0.6)), vec3(...FRAME), frame);
    m.roughnessNode = mix(float(0.1), float(0.6), frame);
    m.metalnessNode = mix(float(0.75), float(0.1), frame);
    m.emissiveNode = vec3(1.0, 0.84, 0.62).mul(float(1).sub(frame)).mul(mix(float(0.04), float(0.35), step(0.62, paneId))).mul(glow);
    M.glass = m;
  }
  return M;
}

// --- The lettering: one canvas atlas -----------------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  name: [0, 0, 1024, 100], // the name on the canopy's fascia (4.6 × 0.46 m)
  roofSign: [0, 108, 1024, 168], // the name on its frame over the east slab (10.4 × 1.7 m)
  badge: [0, 284, 220, 220], // the round "MP" on the canopy's corner (1.05 m)
  stucco: [228, 284, 460, 214] // the stucco wall under the canopy, its doors and lanterns (6.2 × 2.88 m)
};

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  cell('name', (w, h) => {
    g.fillStyle = '#34373a';
    g.font = '700 74px Helvetica, Arial, sans-serif';
    g.fillText('MOUNTAIN PLAZA HOTEL', w / 2, h / 2 + 3, w - 24);
  });
  cell('roofSign', (w, h) => {
    g.font = '700 132px Helvetica, Arial, sans-serif';
    g.lineWidth = 8; g.strokeStyle = '#d8d6d0';
    g.strokeText('MOUNTAIN PLAZA HOTEL', w / 2, h / 2 + 6, w - 24);
    g.fillStyle = '#2b2d30';
    g.fillText('MOUNTAIN PLAZA HOTEL', w / 2, h / 2 + 6, w - 24);
  });
  cell('badge', (w, h) => {
    const r = w / 2 - 4;
    g.fillStyle = '#4a3a2e'; g.beginPath(); g.arc(w / 2, h / 2, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#dcc6b0'; g.beginPath(); g.arc(w / 2, h / 2, r - 12, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.font = '300 104px Helvetica, Arial, sans-serif';
    g.fillText('MP', w / 2, h / 2 + 4, w - 70);
  });
  cell('stucco', (w, h) => {
    // rough white stucco in flat stones' shapes (a seeded scatter), the doors' dark glass in the middle, a pair of
    // lanterns on a timber board each side, a grey service door on the right
    g.fillStyle = '#ebe8e2'; g.fillRect(0, 0, w, h);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    g.strokeStyle = 'rgba(150,144,134,0.55)'; g.lineWidth = 2;
    for (let y = 6; y < h; y += 15) for (let x = (y / 15) % 2 ? 0 : 9; x < w; x += 18) {
      g.beginPath();
      const n = 6, cx = x + rnd() * 6, cy = y + rnd() * 5;
      for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2, rr = 6 + rnd() * 4; g.lineTo(cx + Math.cos(a) * rr * 1.2, cy + Math.sin(a) * rr * 0.8); }
      g.stroke();
    }
    const D = [w * 0.37, w * 0.6]; // the doors (fractions of the width)
    g.fillStyle = '#3d3a36'; g.fillRect(D[0] - 6, h * 0.16 - 6, D[1] - D[0] + 12, h * 0.84 + 6);
    g.fillStyle = '#16191c'; g.fillRect(D[0], h * 0.16, D[1] - D[0], h * 0.84);
    g.fillStyle = '#5c4630'; g.fillRect(D[0], h * 0.16, D[1] - D[0], h * 0.08);
    g.strokeStyle = '#5a5650'; g.lineWidth = 3;
    for (const f of [0.25, 0.5, 0.75]) { const x = D[0] + (D[1] - D[0]) * f; g.beginPath(); g.moveTo(x, h * 0.25); g.lineTo(x, h); g.stroke(); }
    for (const x of [w * 0.2, w * 0.74]) {
      g.fillStyle = '#6b4a2c'; g.beginPath(); g.ellipse(x, h * 0.43, 34, 18, 0, 0, Math.PI * 2); g.fill();
      for (const dx of [-16, 16]) {
        g.fillStyle = '#141414'; g.fillRect(x + dx - 7, h * 0.3, 14, 26);
        g.fillStyle = '#f3d79a'; g.fillRect(x + dx - 5, h * 0.3 + 5, 10, 15);
        g.fillStyle = '#141414'; g.beginPath(); g.moveTo(x + dx - 9, h * 0.3); g.lineTo(x + dx, h * 0.3 - 10); g.lineTo(x + dx + 9, h * 0.3); g.fill();
      }
    }
    g.fillStyle = '#9a9c9c'; g.fillRect(w * 0.86, h * 0.3, w * 0.09, h * 0.7);
    g.fillStyle = '#7d7f80'; g.fillRect(w * 0.86, h * 0.3, 3, h * 0.7);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  parapet: [0.36, 0.355, 0.345], rail: [0.14, 0.05, 0.035], fin: [0.56, 0.555, 0.53], tower: [0.6, 0.595, 0.57],
  timber: [0.33, 0.15, 0.06], coping: [0.5, 0.5, 0.48], fascia: [0.085, 0.06, 0.045], white: [0.62, 0.615, 0.59],
  soffit: [0.3, 0.15, 0.065], plinth: [0.3, 0.3, 0.29], pole: [0.6, 0.6, 0.6], frame: [0.1, 0.1, 0.105],
  swiss: [0.6, 0.02, 0.02], davos: [0.7, 0.52, 0.04], flagWhite: [0.66, 0.66, 0.64]
};

// A strip of wall s0–s1 along F from y0 to y1 into `bucket`: windowed (its bays laid out from the wall's middle) or
// closed; `v0` the v at y = 0 (the floors' grid)
function strip(B, bucket, F, s0, s1, y0, y1, v0, open) {
  if (y1 - y0 < 0.01 || s1 - s0 < 0.01) return;
  const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  const mid = F.len / 2, v = (y) => y + v0 - (open ? 0 : CLOSED);
  B.quad(bucket, P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[s0 - mid, v(y0)], [s1 - mid, v(y0)], [s1 - mid, v(y1)], [s0 - mid, v(y1)]], { half: open ? mid : 0 });
}
// A strip of glazing (uv: metres along the wall, metres up from y = 0)
function glass(B, F, s0, s1, y0, y1) {
  if (y1 - y0 < 0.01 || s1 - s0 < 0.01) return;
  const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  B.quad('glass', P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[s0, y0], [s1, y0], [s1, y1], [s0, y1]]);
}

// The highest ground along s0–s1 of a wall, half a metre out of it
function groundAlong(F, s0, s1) {
  let hi = -Infinity;
  const n = Math.max(1, Math.ceil((s1 - s0) / 1.5));
  for (let k = 0; k <= n; k++) hi = Math.max(hi, groundHeight(...onWall(F, s0 + ((s1 - s0) * k) / n, 0.5)));
  return hi;
}

// Where the windows of a wall begin: the foot of the first storey whose window's sill (`lo` over its foot) clears
// `clear` (the ground or a lower part's roof along it, a quarter metre over it)
const openFrom = (p, clear, lo) => p.floor + Math.max(0, Math.ceil((clear - p.floor - lo) / STOREY)) * STOREY;

// The runs of bays (s0–s1) a test lets through, contiguous ones joined
function runs(list) {
  const out = [];
  for (const c of list) {
    const last = out[out.length - 1];
    if (last && Math.abs(last.s1 - c.s0) < 0.01) last.s1 = c.s1; else out.push({ s0: c.s0, s1: c.s1 });
  }
  return out;
}

// A collider for what stands out of a wall (s0–s1 along it, up to `out` m before it), at world heights (baseY set, so
// liftColliders leaves it be): an oriented box, its long axis (cs, −sn) along the wall (js/buildings.js)
function wallBox(F, s0, s1, out, y0, y1) {
  const [cx, cz] = onWall(F, (s0 + s1) / 2, out / 2), hx = (s1 - s0) / 2, hz = out / 2 + 0.05;
  const cs = F.u[0], sn = -F.u[1];
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}

// A part: its walls bay by bay (each from the ground or the roof of the part before it up to its own roof: windows
// from the first storey clear of both, a closed plinth under them), the balconies' parapets, the fins and the stair
// tower, the roof's edge, the roof
function buildPart(B, p, colliders) {
  const ring = outwardRing(p.ring), line = topLine(p);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    if (p.front) { buildFrontWall(B, p, a, b, F); continue; }
    const kind = p.on ? 'closed' : faceKind(p, a, b);
    const bays = wallBays(F.len).map((c) => {
      const [mx, mz] = onWall(F, c.mid, 0.3);
      const cover = p.on ? p.floor : coverAt(p, mx, mz);
      const ground = groundAlong(F, c.s0, c.s1);
      return { ...c, cover, ground, low: Math.max(MP.base, cover), clear: Math.max(ground, cover) + 0.25, tower: kind === 'balcony' && onTower(...onWall(F, c.mid)) };
    }).filter((c) => c.cover < p.top - 0.05);
    if (!bays.length) continue;
    const glazed = isGlazed(p, a, b) ? p.glazed : null;
    for (const c of bays) {
      if (kind === 'closed' || c.tower) { strip(B, 'plaster', F, c.s0, c.s1, c.low, p.top, UP - p.floor, false); continue; }
      if (glazed) {
        glass(B, F, c.s0, c.s1, c.low, glazed.y1);
        strip(B, 'plaster', F, c.s0, c.s1, glazed.y1, line, UP - p.floor, true);
        strip(B, 'plaster', F, c.s0, c.s1, line, p.top, UP - p.floor, false);
        continue;
      }
      if (kind === 'plaster') {
        const from = Math.max(c.low, openFrom(p, c.clear, PUN.lo));
        strip(B, 'plaster', F, c.s0, c.s1, c.low, from, UP - p.floor, false);
        strip(B, 'plaster', F, c.s0, c.s1, from, line, UP - p.floor, true);
        strip(B, 'plaster', F, c.s0, c.s1, Math.max(from, line), p.top, UP - p.floor, false);
        continue;
      }
      // a balcony face: the storeys under the first balcony floor dark red (the west slab) or white with a window per
      // bay (the east slab's ground floor), the balcony floors over them, the roof's edge
      const bal = p.floor + p.balconyFrom * STOREY, vBal = UP - bal;
      const from = Math.max(c.low, openFrom(p, c.clear, WIN.lo));
      if (p.balconyFrom >= 2) {
        strip(B, 'balcony', F, c.s0, c.s1, c.low, Math.min(from, line), vBal, false);
        strip(B, 'balcony', F, c.s0, c.s1, Math.min(from, line), line, vBal, true);
      } else {
        const pf = Math.max(c.low, openFrom(p, c.clear, PUN.lo));
        strip(B, 'plaster', F, c.s0, c.s1, c.low, Math.min(pf, bal), UP - p.floor, false);
        strip(B, 'plaster', F, c.s0, c.s1, Math.min(pf, bal), bal, UP - p.floor, true);
        strip(B, 'balcony', F, c.s0, c.s1, Math.max(bal, c.low), Math.max(bal, Math.min(from, line)), vBal, false);
        strip(B, 'balcony', F, c.s0, c.s1, Math.max(bal, Math.min(from, line)), line, vBal, true);
      }
      strip(B, 'plaster', F, c.s0, c.s1, line, p.top, UP - p.floor, false);
    }
    if (kind === 'balcony') {
      // the parapets: a slab's edge and a grey upstand with its rail on top, on every balcony floor clear of what
      // stands before the face
      const Bc = MP.balcony;
      for (let k = p.balconyFrom; k < p.storeys; k++) {
        const y = p.floor + k * STOREY;
        for (const r of runs(bays.filter((c) => !c.tower && y > c.cover - 0.3 && y > c.ground - 0.2))) {
          B.box('trim', F, r.s0, r.s1, 0, Bc.out, y - 0.2, y + Bc.h, C.parapet, { top: 'trim' });
          B.box('trim', F, r.s0, r.s1, Bc.out - 0.06, Bc.out + 0.03, y + Bc.h, y + Bc.h + Bc.rail, C.rail);
        }
      }
      // the stair tower standing out of the face, white from the ground to over the roof
      const T = runs(bays.filter((c) => c.tower));
      for (const r of T) {
        B.box('trim', F, r.s0, r.s1, 0, MP.tower.out, MP.base, p.top + 0.3, C.tower, { top: 'roof' });
        colliders.push(wallBox(F, r.s0, r.s1, MP.tower.out, MP.base, p.top));
      }
    }
    // a fin where a slab's balcony face steps: the short wall standing out as far as the parapets
    if (p.slab && kind === 'closed' && F.len < 2) {
      const y0 = Math.max(p.floor + p.balconyFrom * STOREY - 0.2, bays[0].cover);
      B.box('trim', F, -0.05, F.len + 0.05, 0, MP.balcony.out + 0.04, y0, line, C.fin);
    }
    // the roof's edge: timber on the slabs, white on the pavilion and the boxes
    if (p.slab) B.box('trim', F, -0.05, F.len + 0.05, -0.25, MP.balcony.out + 0.06, p.top - 0.42, p.top + 0.06, C.timber, { top: 'roof' });
    else B.box('trim', F, -0.03, F.len + 0.03, -0.3, 0.06, p.top - 0.14, p.top + 0.12, C.coping);
  }
  flatRoof(B, ring, p.top);
}

// A wall of the front: the entrance's face (stucco under the canopy, glazing over it), the glazed faces towards the
// garden over a closed plinth (the restaurant's with the first floor's slab across), the dark fascia, the short ends
// closed
function buildFrontWall(B, p, a, b, F) {
  const Fr = p.front, glassTop = Fr.glassTop;
  const bays = wallBays(F.len).map((c) => {
    const [mx, mz] = onWall(F, c.mid, 0.3);
    return { ...c, cover: coverAt(p, mx, mz), ground: groundAlong(F, c.s0, c.s1), x: onWall(F, c.mid)[0] };
  }).filter((c) => c.cover < p.top - 0.05);
  if (!bays.length) return;
  const v0 = UP - p.floor;
  if (isEntrance(a, b)) {
    const E = MP.entrance, K = E.canopy;
    strip(B, 'plaster', F, 0, F.len, MP.base, K.y0, v0, false);
    glass(B, F, 0, F.len, K.y1, glassTop);
    B.box('trim', F, 0, F.len, 0, 0.12, glassTop, p.top - 0.06, C.fascia);
    return;
  }
  if (F.len < 3) { strip(B, 'plaster', F, 0, F.len, MP.base, p.top, v0, false); return; }
  for (const c of bays) {
    const foot = Math.max(p.floor + 0.25, c.ground + 0.2);
    strip(B, 'plaster', F, c.s0, c.s1, MP.base, foot, v0, false);
    glass(B, F, c.s0, c.s1, foot, glassTop);
  }
  for (const r of runs(bays.filter((c) => c.x > Fr.restaurant))) B.box('trim', F, r.s0, r.s1, 0, 0.1, Fr.band[0], Fr.band[1], C.white);
  for (const restaurant of [true, false]) {
    for (const r of runs(bays.filter((c) => (c.x > Fr.restaurant) === restaurant))) B.box('trim', F, r.s0, r.s1, 0, 0.12, glassTop, p.top - 0.06, restaurant ? C.fascia : C.white);
  }
}

// The entrance: the canopy round the front's south-east corner (white, its soffit in timber), the name on its fascia
// over the entrance's face and the "MP" on its corner, the stucco wall with the doors and lanterns under it, the step
function buildEntrance(B) {
  const E = MP.entrance, K = E.canopy, { F: Fe, corner: ce } = entranceFrame(), { F: Fs, corner: cs } = frontFrame();
  // (the entrance's face runs away from the corner, the south face towards it: s measured from the corner on both)
  const se = (d) => (ce === 0 ? d : Fe.len - d), ss = (d) => (cs === 0 ? d : Fs.len - d);
  const span = (S, d0, d1) => [Math.min(S(d0), S(d1)), Math.max(S(d0), S(d1))];
  const [e0, e1] = span(se, -K.out, Fe.len), [f0, f1] = span(ss, 0, K.wrap);
  for (const [F, s0, s1] of [[Fe, e0, e1], [Fs, f0, f1]]) {
    B.box('trim', F, s0, s1, 0, K.out, K.y0 + 0.08, K.y1, C.white, { top: 'roof' });
    B.box('trim', F, s0, s1, 0, K.out - 0.12, K.y0, K.y0 + 0.08, C.soffit);
  }
  const N = E.name, [n0, n1] = span(se, (Fe.len - N.w) / 2, (Fe.len + N.w) / 2);
  B.decal(Fe, n0, n1, K.out + 0.015, N.y0, N.y1, 'name');
  const G = E.badge, [g0, g1] = span(se, -K.out + 0.12, -K.out + 0.12 + G.size);
  B.decal(Fe, g0, g1, K.out + 0.02, G.y0, G.y0 + G.size, 'badge');
  const S = E.stucco, [t0, t1] = span(se, (Fe.len - S.w) / 2, (Fe.len + S.w) / 2);
  B.decal(Fe, t0, t1, 0.03, S.y0, S.y1, 'stucco');
  // the paved step before the doors
  B.box('trim', Fe, t0 - 0.3, t1, 0, 2.6, 12.9, 13.62, C.plinth, { top: 'trim' });
}

// The flags on the front's roof over the entrance: white poles, a flag on each (the Swiss, a yellow, a white one)
function buildFlags(B) {
  const Fl = MP.flags, { F } = frontFrame(), top = MP.parts.find((q) => q.id === 'front').top;
  const colours = [C.swiss, C.davos, C.flagWhite];
  Fl.at.forEach(([x, z], i) => {
    const s = (x - F.a[0]) * F.u[0] + (z - F.a[1]) * F.u[1], o = (x - F.a[0]) * F.n[0] + (z - F.a[1]) * F.n[1];
    B.box('trim', F, s - 0.04, s + 0.04, o - 0.04, o + 0.04, top, top + Fl.h, C.pole);
    const y1 = top + Fl.h - 0.15, y0 = y1 - 0.95;
    // (a face to each side; what is sewn on lies 1 cm before the cloth and swings with it)
    const cloth = (s0, s1, k, h0, h1, colour) => {
      for (const [side, a, b] of [[1, s0, s1], [-1, s1, s0]]) {
        const P = (q, y) => { const [px, pz] = onWall(F, q, o + side * k); return [px, y, pz]; };
        B.fly(P(a, h0), P(b, h0), P(b, h1), P(a, h1), null, { pole: side, colour, from: s0 - s - 0.05 });
      }
    };
    cloth(s + 0.05, s + 1.45, 0.005, y0, y1, colours[i]);
    if (i === 0) {
      // (the white cross, on both sides of the cloth)
      const m = s + 0.75, h = (y0 + y1) / 2;
      cloth(m - 0.09, m + 0.09, 0.02, h - 0.3, h + 0.3, C.flagWhite);
      cloth(m - 0.3, m + 0.3, 0.02, h - 0.09, h + 0.09, C.flagWhite);
    }
  });
}

// The name over the east slab's roof: two posts and a rail, the letters on them facing the valley
function buildRoofSign(B) {
  const R = MP.roofSign, { F, s } = roofSignFrame(), roof = MP.parts.find((q) => q.id === 'east').top;
  const o = -R.back;
  for (const d of [-R.w / 2 + 0.6, R.w / 2 - 0.6]) B.box('trim', F, s + d - 0.06, s + d + 0.06, o - 0.12, o, roof, R.y1 - 0.15, C.frame);
  B.box('trim', F, s - R.w / 2 + 0.3, s + R.w / 2 - 0.3, o - 0.1, o - 0.02, R.y0 + 0.45, R.y0 + 0.55, C.frame);
  B.decal(F, s - R.w / 2, s + R.w / 2, o + 0.01, R.y0, R.y1, 'roofSign');
}

/**
 * Builds the Mountain Plaza Hotel into `scene`. Returns { group, colliders }: the walls stand on the surveyed outlines
 * (js/landmarks.js SURVEYED_FOOTPRINTS), the colliders are only the east slab's stair tower, which stands out of its
 * face at the ground (the canopy has no posts, the balconies' parapets stand a third of a metre out over the ground
 * floor).
 */
export function buildMountainPlaza(scene) {
  const root = new THREE.Group();
  root.name = 'Mountain Plaza Hotel';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: ['balcony', 'plaster'], name: 'Mountain Plaza' }), M = materials();
  const colliders = [];
  for (const p of MP.parts) buildPart(B, p, colliders);
  buildEntrance(B);
  buildFlags(B);
  buildRoofSign(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('mountain-plaza', { group: root, colliders });
}
