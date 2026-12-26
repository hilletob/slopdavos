import * as THREE from 'three/webgpu';
import { floor, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { KONGRESS, ringPoints } from './landmark-buildings-data.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, flatRoof, litWindow, nightGlow, twoTones, worldNoise } from './building-kit.js';
import { KONGRESS_HOTEL as K, hotelWall, onWall, outwardRing, roomFloors, wallFrame } from './kongress-hotel-data.js';

export { K as KONGRESS_HOTEL };

// The Kongress Hotel (js/kongress-hotel-data.js): white walls with the rooms' windows between panels of light timber, the
// stacks of loggias with timber rails towards the garden, the restaurant's bow over the lawn, the timber band along the
// roof, the blue stair tower and the windowless wall with the name and the star on the Promenade, its low ground floor
// with the entrance. The windows are geometry; five meshes: walls, roofs, glass, trim (vertex colours), lettering.

const C = {
  white: [0.62, 0.62, 0.6], grey: [0.3, 0.31, 0.33], timber: [0.33, 0.19, 0.095], rail: [0.36, 0.215, 0.11], dark: [0.09, 0.06, 0.045],
  frame: [0.5, 0.5, 0.49], slab: [0.42, 0.42, 0.41], stone: [0.33, 0.33, 0.32], mauve: [0.25, 0.21, 0.2], blue: [0.03, 0.07, 0.2],
  metal: [0.45, 0.46, 0.47], pot: [0.42, 0.13, 0.06], fir: [0.025, 0.06, 0.028], flower: [0.45, 0.06, 0.16]
};
const DEEP = -16; // the walls' foot, under the garden

function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.28, 0.28, 0.27], 0.95);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
  if (QUALITY.simpleMaterials) {
    M.wall = SIMPLE_SKINS.plain(C.white, 0.92);
    M.glass = SIMPLE_SKINS.glow([0.05, 0.065, 0.075], 0.15, 0.6, [1.0, 0.74, 0.44], 0.35);
    return M;
  }
  M.wall = new THREE.MeshStandardNodeMaterial({ roughness: 0.93, metalness: 0 });
  M.wall.colorNode = vec3(...C.white).mul(mix(0.92, 1.04, worldNoise(0.35)));
  // (a pane's uv: whole numbers its cell, the fraction the place in it; a curtain at its sides)
  M.glass = new THREE.MeshStandardNodeMaterial({ roughness: 0.12, metalness: 0.5 });
  const U = uv().x, V = uv().y, fu = U.sub(floor(U)), curtain = step(0.8, fu).max(step(fu, 0.14)).mul(0.6);
  M.glass.colorNode = mix(mix(vec3(0.02, 0.028, 0.035), vec3(0.08, 0.1, 0.12), worldNoise(0.09)), vec3(0.32, 0.31, 0.29), curtain);
  M.glass.emissiveNode = litWindow(floor(U), floor(V), 23, { share: 0.55, late: 0.14, tone: twoTones([1.0, 0.72, 0.42], [1.0, 0.86, 0.66], 0.6) }).mul(smoothstep(0, 0.1, fu)).mul(nightGlow());
  return M;
}

// --- The lettering: one canvas atlas --------------------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = { name: [0, 0, 340, 510], roof: [344, 0, 680, 60], flag: [344, 64, 110, 330] };
function atlasTexture() {
  const { canvas, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const spaced = (t, x, y, w) => [...t].forEach((c, i, a) => g.fillText(c, x - w / 2 + (w * (i + 0.5)) / a.length, y));
  // the star: ten blunt rays round an open middle
  const star = (x, y, r) => {
    g.fillStyle = '#1b3f8f';
    for (let i = 0; i < 10; i++) { g.save(); g.translate(x, y); g.rotate((i * Math.PI) / 5); g.beginPath(); g.moveTo(-r * 0.07, -r * 0.42); g.lineTo(-r * 0.15, -r); g.lineTo(r * 0.15, -r); g.lineTo(r * 0.07, -r * 0.42); g.fill(); g.restore(); }
  };
  cell('name', (w) => {
    g.fillStyle = '#6d7175';
    g.font = 'bold 40px Helvetica, Arial, sans-serif'; spaced('KONGRESS', w / 2, 40, 290);
    g.font = '40px Helvetica, Arial, sans-serif'; spaced('HOTEL', w / 2, 118, 280); spaced('DAVOS', w / 2, 196, 280);
    star(w / 2, 370, 128);
  });
  cell('roof', (w, h) => { g.fillStyle = '#e9d9a8'; g.font = 'bold 54px Helvetica, Arial, sans-serif'; g.fillText('KONGRESS HOTEL DAVOS', w / 2, h / 2 + 3, w - 8); });
  cell('flag', (w, h) => {
    g.fillStyle = '#eef1f5'; g.fillRect(0, 0, w, h); star(w / 2, h * 0.3, 42);
    g.fillStyle = '#1b3f8f'; g.font = 'bold 17px Helvetica, Arial, sans-serif';
    ['KONGRESS', 'HOTEL', 'DAVOS'].forEach((t, i) => g.fillText(t, w / 2, h * 0.58 + i * 30));
  });
  return canvasTexture(canvas);
}

// --- Geometry ---------------------------------------------------------------------------------------------------------------
let cellNo = 0;
/** A pane in a wall's frame, `o` before it, its own cell of light */
function pane(B, F, s0, s1, o, y0, y1) {
  const P = (s, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; }, n = cellNo++, u = n % 37, v = Math.floor(n / 37);
  B.quad('glass', P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[u + 0.01, v + 0.01], [u + 0.99, v + 0.01], [u + 0.99, v + 0.99], [u + 0.01, v + 0.99]]);
}
function windowAt(B, F, s, half, y0, y1, { side = false, sill = false } = {}) {
  // (with a side panel: a third of the width timber, between the two panes)
  B.box('trim', F, s - half, s + half, 0, 0.05, y0, y1, side ? C.timber : C.frame);
  const panes = side ? [[s - half + 0.05, s + half * 0.1], [s + half * 0.45, s + half - 0.05]] : half > 0.9 ? [[s - half + 0.06, s - 0.04], [s + 0.04, s + half - 0.06]] : [[s - half + 0.06, s + half - 0.06]];
  for (const [a, b] of panes) {
    if (side) B.box('trim', F, a - 0.04, b + 0.04, 0.05, 0.07, y0 + 0.02, y1 - 0.02, C.frame);
    pane(B, F, a + 0.03, b - 0.03, 0.08, y0 + 0.08, y1 - 0.07);
  }
  if (sill) B.box('trim', F, s - half - 0.12, s + half + 0.12, 0, 0.16, y0 - 0.12, y0, C.white);
}
/** A stretch of wall s0–s1, `o` before the wall's plane: white over the grey line, grey under it on the garden side */
function wallQuad(B, F, s0, s1, o, y0, y1, bucket = 'wall', colour = null) {
  const P = (s, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  B.quad(bucket, P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), undefined, { colour });
}
const GARDEN = new Set([15, 0, 1, 2, 3]);

function buildBlock(B, top) {
  const n = K.ring.length, floors = roomFloors(), line = K.floor;
  for (let i = 0; i < n; i++) {
    const F = hotelWall(i), garden = GARDEN.has(i), foot = garden ? K.grey : DEEP;
    const logs = K.loggias.filter((l) => l.wall === i).sort((a, b) => a.from - b.from);
    if (garden) wallQuad(B, F, 0, F.len, 0, DEEP, K.grey, 'trim', C.grey);
    wallQuad(B, F, 0, F.len, 0, foot, line);
    let at = 0;
    for (const l of [...logs, { from: F.len, to: F.len }]) { if (l.from - at > 0.01) wallQuad(B, F, at, l.from, 0, line, top); at = l.to; }
    for (const l of logs) buildLoggia(B, F, l, floors, top);
  }
  flatRoof(B, outwardRing(K.ring), top);
  for (const h of K.heads) {
    const ring = outwardRing(h.ring), y = top + h.h - K.h;
    for (let i = 0; i < ring.length; i++) { const F = wallFrame(ring[i], ring[(i + 1) % ring.length]); wallQuad(B, F, 0, F.len, 0, top - 0.2, y); }
    flatRoof(B, ring, y);
  }
}
// The loggias of one stack: the rooms' glass set back, slabs, walls between them, a rail of upright boards
function buildLoggia(B, F, l, floors, top) {
  const D = K.deep, w = (l.to - l.from) / l.bays;
  wallQuad(B, F, l.from, l.to, -D, K.floor, top);
  for (const [s, dir] of [[l.from, 1], [l.to, -1]]) B.box('trim', F, Math.min(s, s + dir * 0.05), Math.max(s, s + dir * 0.05), -D, 0, K.floor, top, C.white);
  for (let b = 1; b < l.bays; b++) B.box('trim', F, l.from + b * w - 0.06, l.from + b * w + 0.06, -D, -0.02, K.floor, top, C.dark);
  floors.forEach((y) => {
    B.box('trim', F, l.from, l.to, -D, 0.05, y - 0.16, y + 0.04, C.slab);
    B.box('trim', F, l.from, l.to, 0.02, 0.09, y - 0.14, y + 0.92, C.rail);
    B.box('trim', F, l.from - 0.03, l.to + 0.03, -0.02, 0.14, y + 0.92, y + 1.0, C.timber);
    for (let b = 0; b < l.bays; b++) {
      const s0 = l.from + b * w + 0.25, s1 = s0 + w - 0.5;
      B.box('trim', F, s0 - 0.06, s1 + 0.06, -D, -D + 0.04, y + 0.04, y + 2.25, C.timber);
      pane(B, F, s0, (s0 + s1) / 2 - 0.03, -D + 0.06, y + 0.12, y + 2.18);
      pane(B, F, (s0 + s1) / 2 + 0.03, s1, -D + 0.06, y + 0.12, y + 2.18);
      // (red flowers on the middle stack's rails)
      if (l.wall === 2) B.box('trim', F, s0 + 0.2, s1 - 0.2, 0.09, 0.27, y + 0.82, y + 1.08, C.flower);
    }
  });
  for (const s of [l.from + 0.05, l.to - 0.05]) B.box('trim', F, s - 0.05, s + 0.05, -0.03, 0.07, K.floor, top, C.timber);
}

function buildWindows(B, top) {
  for (const w of K.windows) {
    const F = hotelWall(w.wall);
    if (w.strip) B.box('trim', F, w.at - w.half, w.at + w.half, 0, 0.035, K.floor + 0.1, top - 0.5, C.timber);
    for (const y of roomFloors()) windowAt(B, F, w.at, w.half, y + 0.85, y + 2.2, w);
  }
  for (const [i, s, half, y0, y1] of K.low) windowAt(B, hotelWall(i), s, half, y0, y1, { side: half > 1 && y0 > -2.6 });
  // the restaurant's bow
  const b = K.bow, F = hotelWall(b.wall), w = (b.to - b.from) / b.panes;
  B.box('trim', F, b.from, b.to, 0, b.out, b.y0, b.y1, C.timber, { top: 'roof' });
  for (let i = 0; i < b.panes; i++) pane(B, F, b.from + i * w + 0.18, b.from + (i + 1) * w - 0.18, b.out + 0.03, b.y0 + 1.05, b.y1 - 0.55);
}

// The stair tower: a half-round of glass in blue frames, floor by floor, its white cap over the roof's edge
function buildStair(B) {
  const T = K.stair, F = hotelWall(T.wall), N = 10, [y0, y1] = [T.y0, T.cap[0]];
  const ring = (r) => Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * Math.PI; return onWall(F, T.at - Math.cos(a) * r, Math.sin(a) * r + 0.1); });
  const side = (r, a, b, bucket, colour) => { const q = ring(r); for (let i = 0; i < N; i++) { const [p0, p1] = [q[i], q[i + 1]]; B.quad(bucket, [p0[0], a, p0[1]], [p1[0], a, p1[1]], [p1[0], b, p1[1]], [p0[0], b, p0[1]], bucket === 'glass' ? [[40.3, 0.3], [40.6, 0.3], [40.6, 0.6], [40.3, 0.6]] : undefined, { colour }); } };
  side(T.r, y0, y1, 'glass');
  for (let y = y0; y < y1; y += 1.05) side(T.r + 0.03, y, y + 0.09, 'trim', C.blue);
  ring(T.r + 0.04).forEach(([x, z], i) => { if (i % 2) return; const f = { a: [x, z], u: F.u, n: F.n, len: 1 }; B.box('trim', f, -0.05, 0.05, -0.05, 0.05, y0, y1, C.blue); });
  side(T.r + 0.22, ...T.cap, 'trim', C.white);
  side(T.r + 0.15, DEEP, y0, 'trim', C.stone);
  const lid = [...ring(T.r + 0.22), onWall(F, T.at + T.r, -1.2), onWall(F, T.at - T.r, -1.2)];
  flatRoof(B, lid, T.cap[1]);
  for (const s of [T.at - T.r - 0.2, T.at + T.r + 0.1]) B.box('trim', F, s, s + 0.1, -1.2, 0.1, K.band.y1, T.cap[1], C.white);
}

function buildRoofEdge(B, top) {
  const b = K.band, n = K.ring.length;
  for (let i = 0; i < n; i++) {
    const F = hotelWall(i);
    if (b.not.includes(i)) { B.box('trim', F, -0.03, F.len + 0.03, -0.25, 0.06, top - 0.05, top + 0.3, C.metal); continue; }
    if (F.len < 2) { B.box('trim', F, 0, F.len, -0.3, b.out, b.y0, b.y1, C.timber); continue; }
    B.box('trim', F, -b.out * 0.6, F.len + b.out * 0.6, -0.3, b.out, b.y0, b.y1, C.timber, { top: 'roof' });
    // (the boards' joints and the dark eaves' line under them)
    for (const y of [b.y0 + 0.36, b.y0 + 0.74]) B.box('trim', F, -b.out * 0.6, F.len + b.out * 0.6, b.out, b.out + 0.015, y, y + 0.04, C.dark);
  }
  const r = K.roofName, F = hotelWall(r.wall);
  B.decal(F, r.from, r.to, b.out + 0.12, b.y1 - 0.1, b.y1 - 0.1 + r.h, 'roof');
  const N = K.name, W = hotelWall(N.wall);
  B.box('trim', W, W.len - N.stone, W.len + 0.05, 0, 0.05, 1, top, C.stone);
  B.decal(W, N.at - N.w / 2, N.at + N.w / 2, 0.05, N.y0, N.y1, 'name');
}

// The ground floor on the Promenade, the entrance, the plants on its parapet, the flags
function buildBase(B, colliders) {
  const b = K.base, ring = b.ring;
  flatRoof(B, ring, b.top);
  for (let i = 0; i < b.walls; i++) {
    const F = wallFrame(ring[i], ring[i + 1]), glass = b.glass.includes(i), y0 = K.street;
    B.box('trim', F, -0.2, F.len + 0.2, -0.25, b.out, b.top - 0.75, b.top - 0.75 + b.parapet, C.stone);
    if (glass) {
      wallQuad(B, F, 0, F.len, 0, DEEP, y0 + 0.1, 'trim', C.stone);
      const k = Math.max(1, Math.round(F.len / 1.3)), w = F.len / k;
      for (let j = 0; j < k; j++) { pane(B, F, j * w + 0.05, (j + 1) * w - 0.05, 0, y0 + 0.1, b.top - 0.7); B.box('trim', F, j * w - 0.05, j * w + 0.05, -0.05, 0.06, y0, b.top - 0.7, C.dark); }
    } else {
      wallQuad(B, F, 0, F.len, 0, DEEP, b.top, 'trim', C.mauve);
      if (F.len > 2.4) {
        const s0 = 0.5, s1 = F.len - 0.5, k = Math.max(1, Math.round((s1 - s0) / 1.3)), w = (s1 - s0) / k;
        B.box('trim', F, s0, s1, 0, 0.05, y0 + 0.95, b.top - 0.95, C.dark);
        for (let j = 0; j < k; j++) pane(B, F, s0 + j * w + 0.06, s0 + (j + 1) * w - 0.06, 0.07, y0 + 1.03, b.top - 1.03);
      }
    }
    // a small conifer in a red box every two metres or so
    for (let s = 1.1; s < F.len - 0.5; s += 2.1) {
      const y = b.top - 0.75 + b.parapet;
      B.box('trim', F, s - 0.45, s + 0.45, -0.2, 0.3, y, y + 0.32, C.pot);
      const [cx, cz] = onWall(F, s, 0.05), Q = [[0.3, 0.3], [-0.3, 0.3], [-0.3, -0.3], [0.3, -0.3]].map(([p, q]) => [cx + p, y + 0.32, cz + q]);
      for (let j = 0; j < 4; j++) B.tri('trim', Q[(j + 1) % 4], Q[j], [cx, y + 1.5, cz], undefined, { colour: C.fir });
    }
    const [p, q] = [ring[i], ring[i + 1]], L = F.len, g = Math.min(groundHeight(...p), groundHeight(...q)), hx = L / 2, hz = 0.3;
    if (L < 0.3) continue;
    const [cx, cz] = onWall(F, L / 2, -0.3), cs = F.u[0], sn = -F.u[1], ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
    colliders.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: g - 1, minY: g - 1, maxY: b.top + 0.4, obb: { cx, cz, hx, hz, cs, sn } });
  }
  for (const [x, z] of K.flags) {
    const y = groundHeight(x, z), f = { a: [x, z], u: [1, 0], n: [0, 1], len: 1 }, k = { a: [x + 1.15, z], u: [-1, 0], n: [0, -1], len: 1 };
    B.box('trim', f, -0.05, 0.05, -0.05, 0.05, y - 0.5, y + 7.2, C.metal);
    B.decal(f, 0.08, 1.15, 0.01, y + 3.8, y + 7.0, 'flag', { fly: 1 });
    B.decal(k, 0, 1.07, 0.01, y + 3.8, y + 7.0, 'flag', { fly: -1 });
  }
}

/** Builds the Kongress Hotel into `scene`. Returns { group, colliders }: the block's walls are the complex's
 *  (js/landmark-buildings.js), here only the ground floor's on the Promenade. */
export function buildKongressHotel(scene) {
  const root = new THREE.Group(), colliders = [];
  root.name = 'Kongress Hotel';
  root.userData.terrain = 'absolute';
  cellNo = 0;
  const foot = Math.min(...KONGRESS.parts.flatMap((p) => ringPoints(p.ring).map(([x, z]) => groundHeight(x, z)))), top = foot + K.h;
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, name: 'Kongress Hotel' }), M = materials();
  buildBlock(B, top);
  buildWindows(B, top);
  buildStair(B);
  buildRoofEdge(B, top);
  buildBase(B, colliders);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return { group: root, colliders };
}
