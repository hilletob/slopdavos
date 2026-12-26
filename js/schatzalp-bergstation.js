import * as THREE from 'three/webgpu';
import { floor, fract, mix, positionWorld, smoothstep, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, litWindow, nightGlow, twoTones, worldNoise } from './building-kit.js';
import { BERGSTATION as K, WAY, face, mainRoof, onWall, solidWalls, toWorld, wallCollider, wayFrame, wayPosts, wingRoof } from './schatzalp-bergstation-data.js';

// The Schatzalpbahn's top station (js/schatzalp-bergstation-data.js): the white front with the round arch the cars run
// into, the restaurant's timber storey with its wide windows standing out over it, the big roof with the block rising
// from it, the kiosk of round logs by the entrance, and the white covered way to the hotel. The hall behind the arch
// (its walls, the stepped platform) is drawn by js/bergbahnen.js. Meshes: plaster, logs, three roofs, glass, trim, decals.

excludeBuildings(K.exclude);
SURVEYED_FOOTPRINTS.set(K.osm, []); // (all its colliders are here: OSM's outline would close the hall)
SURVEYED_FOOTPRINTS.set(WAY.osm, []);
SHOP_EXCLUSIONS.add(K.osm);
SHOP_EXCLUSIONS.add('n6184669513'); // (the Panorama Restaurant: its name is by its door, below)

const C = {
  white: [0.66, 0.65, 0.61], log: [0.2, 0.095, 0.04], post: [0.23, 0.11, 0.045], dark: [0.035, 0.028, 0.022], door: [0.13, 0.055, 0.03],
  frame: [0.12, 0.06, 0.03], soffit: [0.5, 0.48, 0.44], stone: [0.27, 0.265, 0.25], step: [0.42, 0.41, 0.39], steel: [0.4, 0.42, 0.43],
  paint: [0.72, 0.72, 0.7], deck: [0.3, 0.27, 0.23], cloth: [0.74, 0.7, 0.6], bin: [0.05, 0.13, 0.34]
};

function materials() {
  const M = {};
  // (the big roof slate-dark, the flat ones of felt, the northern block's overgrown: the orthophoto)
  M.roof = SIMPLE_SKINS.snowRoof([0.07, 0.078, 0.092], 0.85);
  M.felt = SIMPLE_SKINS.snowRoof([0.3, 0.29, 0.27], 0.95);
  M.moss = SIMPLE_SKINS.snowRoof([0.12, 0.125, 0.055], 0.98);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
  if (QUALITY.simpleMaterials) {
    M.wall = SIMPLE_SKINS.plain(C.white, 0.93);
    M.log = SIMPLE_SKINS.plain(C.log, 0.9);
    M.glass = SIMPLE_SKINS.glow([0.05, 0.065, 0.075], 0.15, 0.6, [1.0, 0.74, 0.44], 0.4);
    return M;
  }
  M.wall = new THREE.MeshStandardNodeMaterial({ roughness: 0.94, metalness: 0 });
  M.wall.colorNode = vec3(...C.white).mul(mix(0.9, 1.04, worldNoise(0.4)));
  // (round logs, 28 cm each: dark in the joints)
  M.log = new THREE.MeshStandardNodeMaterial({ roughness: 0.88, metalness: 0 });
  const f = fract(positionWorld.y.div(0.28)), bulge = smoothstep(0, 0.22, f).mul(smoothstep(1, 0.8, f));
  M.log.colorNode = vec3(...C.log).mul(mix(0.4, 1.1, bulge)).mul(mix(0.8, 1.2, worldNoise(1.7)));
  M.glass = new THREE.MeshStandardNodeMaterial({ roughness: 0.12, metalness: 0.5 });
  const U = uv().x, V = uv().y;
  M.glass.colorNode = mix(vec3(0.02, 0.028, 0.035), vec3(0.08, 0.1, 0.12), worldNoise(0.09));
  M.glass.emissiveNode = litWindow(floor(U), floor(V), 41, { share: 0.7, late: 0.1, tone: twoTones([1.0, 0.7, 0.38], [1.0, 0.82, 0.58], 0.6) }).mul(nightGlow());
  return M;
}

// --- The boards: one canvas atlas -----------------------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = { oval: [0, 0, 500, 260], kiosk: [0, 270, 400, 100], tickets: [0, 380, 700, 120], restaurant: [510, 0, 500, 110], name: [510, 120, 500, 130] };
function atlasTexture() {
  const { canvas, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  cell('oval', (w, h) => {
    g.fillStyle = '#26282b'; g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 - 3, h / 2 - 3, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f2f1ec'; g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 - 13, h / 2 - 13, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#a8322e';
    g.font = '50px Georgia, "Times New Roman", serif'; g.fillText('HOTEL', w / 2, h * 0.25);
    g.font = '66px Georgia, "Times New Roman", serif'; g.fillText('SCHATZALP', w / 2, h * 0.51, w - 60);
    g.font = '36px Georgia, "Times New Roman", serif'; g.fillText('ENTRÉE', w / 2, h * 0.76);
  });
  const board = (key, lines, size) => cell(key, (w, h) => {
    g.fillStyle = '#4a2512'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f0ebe0'; g.font = `bold ${size}px Helvetica, Arial, sans-serif`;
    lines.forEach((t, i) => g.fillText(t, w / 2, (h * (i + 0.5)) / lines.length + 2, w - 24));
  });
  board('kiosk', ['KASSE / KIOSK'], 50);
  board('tickets', ['TOILETTEN   GÜLTIGE FAHRAUSWEISE', 'NACH DAVOS PLATZ'], 40);
  board('restaurant', ['PANORAMA RESTAURANT'], 42);
  board('name', ['SCHATZALP', '1861 m ü. M.'], 48);
  return canvasTexture(canvas);
}

// --- Geometry ---------------------------------------------------------------------------------------------------------------
let cellNo = 0;
// A flat piece of a wall by its facing (js/schatzalp-bergstation-data.js face): from–to along it, `o` before it
function wall(B, bucket, kind, plane, from, to, y0, y1, { o = 0, colour = null } = {}) {
  const { F, at } = face(kind, plane), [a, b] = [at(from), at(to)].sort((p, q) => p - q);
  const P = (s, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  // (a sloping head: y1 a function of the place along the wall)
  const back = (s) => (at(0) > at(1) ? at(0) - s : s - at(0)), top = typeof y1 === 'function' ? (s) => y1(back(s)) : () => y1;
  B.quad(bucket, P(a, y0), P(b, y0), P(b, top(b)), P(a, top(a)), undefined, { colour });
}
function box(B, kind, plane, from, to, o0, o1, y0, y1, colour, opt) {
  const { F, at } = face(kind, plane), [a, b] = [at(from), at(to)].sort((p, q) => p - q);
  B.box('trim', F, a, b, o0, o1, y0, y1, colour, opt);
}
function pane(B, kind, plane, from, to, o, y0, y1) {
  const { F, at } = face(kind, plane), [a, b] = [at(from), at(to)].sort((p, q) => p - q), n = cellNo++, u = n % 31, v = Math.floor(n / 31);
  const P = (s, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  B.quad('glass', P(a, y0), P(b, y0), P(b, y1), P(a, y1), [[u + 0.01, v + 0.01], [u + 0.99, v + 0.01], [u + 0.99, v + 0.99], [u + 0.01, v + 0.99]]);
}
/** `count` framed windows spread over from–to */
function windows(B, kind, plane, from, to, count, half, y0, y1, o = 0, frame = C.frame) {
  for (let i = 0; i < count; i++) {
    const m = from + ((to - from) * (i + 0.5)) / count;
    box(B, kind, plane, m - half, m + half, o, o + 0.06, y0, y1, frame);
    const parts = half > 0.9 ? 2 : 1;
    for (let k = 0; k < parts; k++) pane(B, kind, plane, m - half + 0.08 + (k * 2 * half) / parts, m - half - 0.08 + ((k + 1) * 2 * half) / parts, o + 0.08, y0 + 0.08, y1 - 0.08);
  }
}
/** A roof's sheet over points [s, t, y] (one plane): the top, its underside, its edges */
function sheet(B, pts, thick = 0.24, bucket = 'roof') {
  let P = pts.map(([s, t, y]) => { const [x, z] = toWorld(s, t); return [x, y, z]; });
  let area = 0;
  P.forEach((p, i) => { const q = P[(i + 1) % P.length]; area += p[0] * q[2] - q[0] * p[2]; });
  if (area > 0) P = P.reverse(); // (the top faces up)
  const low = ([x, y, z]) => [x, y - thick, z], n = P.length;
  for (let i = 1; i < n - 1; i++) {
    B.tri(bucket, P[0], P[i], P[i + 1]);
    B.tri('trim', low(P[0]), low(P[i + 1]), low(P[i]), undefined, { colour: C.soffit });
  }
  for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; B.quad('trim', low(a), low(b), b, a, undefined, { colour: C.frame }); }
}
const flat = (B, r, y, over = 0, bucket = 'felt') => sheet(B, [[r.s0 - over, r.t0 - over, y], [r.s1 + over, r.t0 - over, y], [r.s1 + over, r.t1 + over, y], [r.s0 - over, r.t1 + over, y]], 0.3, bucket);

// The front to the valley: the white wall with the arch, the restaurant's storey over it, the ledge with door and niche
function buildFront(B) {
  const { arch: A, restaurant: R, jut: J, wing: W, foot } = K, r = (A.to - A.from) / 2, mid = (A.from + A.to) / 2, N = 16;
  wall(B, 'wall', 'front', 0, 0, A.from, foot, R);
  wall(B, 'wall', 'front', 0, A.to, 23.1, foot, R);
  const { F, at } = face('front', 0), P = (s, y, o) => { const [x, z] = onWall(F, at(s), o); return [x, y, z]; };
  const curve = Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * Math.PI; return [mid - Math.cos(a) * r, A.spring + Math.sin(a) * r]; });
  for (let i = 0; i < N; i++) {
    const [s0, y0] = curve[i], [s1, y1] = curve[i + 1]; // (s runs to the left, seen from outside)
    B.quad('wall', P(s1, y1, 0), P(s0, y0, 0), P(s0, R, 0), P(s1, R, 0));
    B.quad('wall', P(s0, y0, 0), P(s1, y1, 0), P(s1, y1, -A.deep), P(s0, y0, -A.deep)); // the arch's underside
  }
  B.quad('wall', P(A.from, foot, -A.deep), P(A.from, foot, 0), P(A.from, A.spring, 0), P(A.from, A.spring, -A.deep));
  B.quad('wall', P(A.to, foot, 0), P(A.to, foot, -A.deep), P(A.to, A.spring, -A.deep), P(A.to, A.spring, 0));
  // (the riser between the cutting's bed and the hall's floor, which lies 30 cm higher: js/bergbahnen.js)
  box(B, 'front', 0, A.from, 11.7, -0.42, -0.2, 293.3, 294.2, C.step);
  // the restaurant: timber, wide windows between posts, its floor's underside white
  const storey = (plane, from, to, panes) => {
    const y1 = 305.4;
    wall(B, 'log', 'front', plane, from, to, R, y1);
    wall(B, 'trim', 'front', plane, from, to, R - 0.02, R + 0.3, { o: 0.03, colour: C.frame });
    windows(B, 'front', plane, from + 0.3, to - 0.3, panes, (to - from - 0.6) / panes / 2 - 0.16, R + 1.05, R + 2.6);
    for (let i = 0; i <= panes; i++) { const s = from + 0.3 + ((to - from - 0.6) * i) / panes; box(B, 'front', plane, s - 0.12, s + 0.12, 0, 0.12, R, y1, C.post); }
  };
  storey(-J, 0, 23.1, 8);
  box(B, 'front', 0, 0, 23.1, 0, J, R - 0.12, R, C.soffit);
  for (const [kind, s] of [['ne', 0], ['sw', 23.1]]) wall(B, 'log', kind, s, -J, kind === 'sw' ? W.t0 : 0, R - 0.1, 305.4);
  wall(B, 'wall', 'front', W.t0, 23.1, W.s1, foot, R);
  storey(W.t0, 23.1, W.s1, 3);
  // the ledge: a wall of rough stone, a slab, a steel railing, the brown door, the arched niche
  const L = K.ledge;
  box(B, 'front', 0, L.from, L.to, 0, L.out, L.y - 6, L.y - 0.12, C.stone);
  box(B, 'front', 0, L.from - 0.05, L.to, 0, L.out + 0.08, L.y - 0.12, L.y, C.step);
  railing(B, 'front', -L.out, L.from, L.to, L.y);
  railing(B, 'ne', L.from, -L.out, -0.05, L.y);
  box(B, 'front', 0, K.door.s - K.door.half - 0.1, K.door.s + K.door.half + 0.1, 0, 0.04, L.y, L.y + K.door.h + 0.1, C.white);
  box(B, 'front', 0, K.door.s - K.door.half, K.door.s + K.door.half, 0.04, 0.07, L.y + 0.03, L.y + K.door.h, C.door);
  const n = K.niche, y = L.y + n.h - n.half, Q = (a) => P(n.s - Math.cos(a) * n.half, y + Math.sin(a) * n.half, 0.02);
  for (let i = 0; i < 10; i++) B.tri('trim', P(n.s, y, 0.02), Q((i / 10) * Math.PI), Q(((i + 1) / 10) * Math.PI), undefined, { colour: C.dark });
  wall(B, 'trim', 'front', 0, n.s - n.half, n.s + n.half, L.y + 0.4, y, { o: 0.02, colour: C.dark });
  // the station's name beside the arch
  decal(B, 'front', 0, 1, 4.6, 0.04, 299.8, 300.75, 'name');
  // the landing on the arch's right, at the slope's height, and its handrail
  const g = Math.max(groundHeight(...toWorld(5.9, -0.3)), groundHeight(...toWorld(5.9, -2.2))) + 0.06;
  box(B, 'front', 0, 5.45, 6.3, -A.deep, 2.4, g - 1.6, g, C.step);
  railing(B, 'sw', 5.5, -2.4, -0.1, g);
}
/** A steel railing: posts, a handrail, two bars */
function railing(B, kind, plane, from, to, y) {
  const n = Math.max(1, Math.round((to - from) / 1.6));
  for (let i = 0; i <= n; i++) { const s = from + ((to - from) * i) / n; box(B, kind, plane, s - 0.025, s + 0.025, -0.05, 0, y, y + 1.05, C.steel); }
  for (const h of [0.35, 0.7, 1.02]) box(B, kind, plane, from, to, -0.045, -0.005, y + h, y + h + 0.04, C.steel);
}
function decal(B, kind, plane, from, to, o, y0, y1, key) {
  const { F, at } = face(kind, plane), [a, b] = [at(from), at(to)].sort((p, q) => p - q);
  B.decal(F, a, b, o, y0, y1, key);
}

function buildSides(B) {
  const { foot, restaurant: R, main: M, wing: W, strip: S, notch: H, block: Q, north: N, corner: E } = K;
  // the north-east side: plaster, the restaurant's timber storey over it as far as the hall reaches
  wall(B, 'wall', 'ne', 0, 0, E.t0, foot, R);
  wall(B, 'log', 'ne', 0, 0, E.t0, R, S.top - 0.2);
  windows(B, 'ne', 0, 1, 16, 5, 1.1, R + 1.05, R + 2.6);
  // the big roof's gable ends: over the flat strip, and over the wing's roof and the forecourt
  wall(B, 'log', 'ne', M.s0, -K.jut, K.ridge, S.top - 0.2, (t) => mainRoof(t) - 0.2);
  wall(B, 'log', 'back', K.ridge, M.s0, H.s1, H.top - 0.2, mainRoof(K.ridge) - 0.2);
  wall(B, 'log', 'sw', M.s1, W.t0, K.ridge, R, (t) => mainRoof(t) - 0.2);
  wall(B, 'log', 'sw', M.s1, K.ridge, 26, R, (t) => mainRoof(t) - 0.2);
  wall(B, 'wall', 'sw', M.s1, W.t1, 26, foot, R);
  windows(B, 'sw', M.s1, 16.4, 25.4, 3, 0.75, 304.3, 305.6);
  // the wing's end and its rear side with the restaurant's door on the forecourt
  wall(B, 'wall', 'sw', W.s1, W.t0, W.t1, foot, R);
  wall(B, 'log', 'sw', W.s1, W.t0, W.t1, R, 305.4);
  windows(B, 'sw', W.s1, 2.2, 14.2, 4, 1.15, R + 1.05, R + 2.6);
  wall(B, 'wall', 'back', W.t1, W.s0, W.s1, foot, R);
  wall(B, 'log', 'back', W.t1, W.s0, W.s1, R, wingRoof(W.t1) - 0.2);
  const g = groundHeight(...toWorld(25, W.t1 + 0.8));
  box(B, 'back', W.t1, 24, 26, 0, 0.08, g - 0.3, g + 2.35, C.post);
  for (const s of [24.12, 25.04]) pane(B, 'back', W.t1, s, s + 0.84, 0.1, g + 0.12, g + 2.2);
  box(B, 'back', W.t1, 23.8, 26.2, 0, 1.2, g - 0.6, g + 0.04, C.step);
  decal(B, 'back', W.t1, 26.5, 29.9, 0.06, g + 1.75, g + 2.45, 'restaurant');
  // the block over the roof
  for (const [kind, plane, a, b] of [['front', Q.t0, Q.s0, Q.s1], ['back', Q.t1, Q.s0, Q.s1], ['ne', Q.s0, Q.t0, Q.t1], ['sw', Q.s1, Q.t0, Q.t1]]) {
    wall(B, 'wall', kind, plane, a, b, 306, Q.top - 0.2);
    if (kind !== 'front') windows(B, kind, plane, a + 0.6, b - 0.6, 4, 0.5, 309.4, 310.8);
    if (kind === 'ne') windows(B, kind, plane, a + 0.6, b - 0.6, 4, 0.5, 306.9, 308.2);
  }
  // the rear: logs to the forecourt, the northern block's plaster
  wall(B, 'log', 'back', M.back, N.s1, M.s1 - 1, 300, mainRoof(M.back) - 0.2);
  windows(B, 'back', M.back, 9, 17.5, 3, 0.6, 304.2, 305.4);
  wall(B, 'wall', 'sw', N.s1, H.t1, N.t1, 299, N.top - 0.2);
  wall(B, 'wall', 'back', N.t1, N.s0, N.s1, foot, N.top - 0.2);
  wall(B, 'wall', 'ne', N.s0, N.t0, N.t1, foot, N.top - 0.2);
  wall(B, 'wall', 'front', N.t0, N.s0, N.s1, 305, N.top - 0.2);
  wall(B, 'wall', 'ne', E.s0, E.t0, E.t1, foot, E.top - 0.2);
  wall(B, 'wall', 'front', E.t0, E.s0, E.s1, foot, E.top - 0.2);
  wall(B, 'wall', 'front', N.t0, N.s0, E.s0, foot, 305);
  wall(B, 'wall', 'sw', E.s1, E.t0, E.t1, 305.5, E.top - 0.2);
  windows(B, 'back', N.t1, -4.4, 6.6, 4, 0.6, 305.6, 307);
  windows(B, 'ne', N.s0, 31.5, 43, 4, 0.6, 305.6, 307);
  windows(B, 'sw', N.s1, 35.4, 43, 3, 0.6, 305.6, 307);
  // (the northern block's own door on the Bobbahnstrasse's side)
  const h = groundHeight(...toWorld(N.s1 + 0.8, 39));
  box(B, 'sw', N.s1, 38.45, 39.55, 0, 0.07, h - 0.4, h + 2.15, C.door);
}

function buildRoofs(B) {
  const { main: M, wing: W, strip: S, notch: H, block: Q, north: N, corner: E } = K, e = M.eaves, s0 = M.s0 - 0.1, s1 = M.s1 + 0.5, y = mainRoof;
  // the big roof: the valley side, and what the block leaves of the rear side
  sheet(B, [[s0, -e, y(-e)], [s1, -e, y(-e)], [s1, K.ridge, y(K.ridge)], [s0, K.ridge, y(K.ridge)]]);
  sheet(B, [[Q.s1, K.ridge, y(K.ridge)], [s1, K.ridge, y(K.ridge)], [s1, Q.t1, y(Q.t1)], [Q.s1, Q.t1, y(Q.t1)]]);
  sheet(B, [[N.s1, Q.t1, y(Q.t1)], [s1, Q.t1, y(Q.t1)], [s1, 34.8, y(34.8)], [N.s1, 34.8, y(34.8)]]);
  // the wing: its two sides and the hip
  const w = wingRoof, r = K.wingRidge, b = W.t1 + 0.5, ey = 305.75, v = W.eave;
  sheet(B, [[s1, -0.1, w(-0.1)], [v, -0.1, w(-0.1)], [W.hip, r, w(r)], [s1, r, w(r)]]);
  sheet(B, [[s1, r, w(r)], [W.hip, r, w(r)], [v, b, w(b)], [s1, b, w(b)]]);
  sheet(B, [[v, -0.1, w(-0.1)], [v, b, w(b)], [W.hip, r, w(r)]]);
  box(B, 'sw', W.s1, W.t0, W.t1, 0, 0.12, ey - 0.45, ey - 0.25, C.post);
  // the flat ones
  flat(B, { s0: S.s0 - 0.2, s1: S.s1, t0: -0.9, t1: S.t1 }, S.top);
  flat(B, H, H.top);
  flat(B, Q, Q.top, 0.35);
  flat(B, N, N.top, 0.25, 'moss');
  flat(B, E, E.top, 0.15);
  // two chimneys and the big roof's ridge
  for (const [s, t] of [[15.5, 26], [10.5, 22]]) { box(B, 'front', t, s - 0.4, s + 0.4, -0.7, 0, Q.top - 0.2, Q.top + 1, C.soffit); }
}

// The kiosk and the entrance under the big roof's end: round logs, the ticket window, the passage to the platform
function buildKiosk(B) {
  const { kiosk: Q, entrance: E, main: M } = K, s = Q.s, roof = (t) => mainRoof(t) - 0.24, y = Q.floor;
  wall(B, 'log', 'sw', s, 26, M.back, 300, roof);
  wall(B, 'log', 'back', 26, s, M.s1, 300, roof(26)); // (the jog beside the entrance)
  // the passage: dark, boarded round, its glass doors standing back
  box(B, 'sw', s, E.from, E.to, 0, 0.05, 301, E.top, C.dark);
  for (const t of [E.from, E.to]) box(B, 'sw', s, t - 0.14, t + 0.14, 0, 0.2, 301, E.top + 0.1, C.post);
  for (const [a, b] of [[E.from + 0.2, 27.75], [27.85, E.to - 0.2]]) pane(B, 'sw', s, a, b, 0.07, y + 0.1, y + 2.1);
  decal(B, 'sw', s, 26.2, 29.4, 0.24, E.top - 0.02, E.top + 0.53, 'tickets');
  // the ticket window: three panes, a shelf with flowers, its board
  box(B, 'sw', s, Q.from, Q.to - 0.5, 0, 0.05, Q.sill - 0.05, Q.head + 0.05, C.frame);
  const w = (Q.to - 0.5 - Q.from) / 3;
  for (let i = 0; i < 3; i++) pane(B, 'sw', s, Q.from + i * w + 0.05, Q.from + (i + 1) * w - 0.05, 0.07, Q.sill, Q.head);
  box(B, 'sw', s, Q.from - 0.1, Q.to - 0.4, 0, 0.35, Q.sill - 0.13, Q.sill - 0.05, C.post);
  box(B, 'sw', s, 31, 32.3, 0.36, 0.4, Q.head - 0.02, Q.head + 0.3, C.post);
  decal(B, 'sw', s, 31, 32.3, 0.42, Q.head - 0.02, Q.head + 0.3, 'kiosk');
  // the post at the corner, the purlins' round ends under the roof
  for (const t of [29.5, M.back - 0.15]) box(B, 'sw', s, t - 0.17, t + 0.17, 0.05, 0.4, 301, roof(t) - 0.1, C.post);
  for (const t of [29.5, 31.9, M.back - 0.15, 22, 17.5]) {
    const { F, at } = face('sw', t < 26 ? M.s1 : s), a = at(t), n = 8, R = 0.21, c = roof(t) - R, o = t < 26 ? 0.45 : 1.4;
    const P = (k, d) => { const [x, z] = onWall(F, a + Math.cos((k / n) * Math.PI * 2) * R, d); return [x, c + Math.sin((k / n) * Math.PI * 2) * R, z]; };
    for (let k = 0; k < n; k++) {
      B.quad('trim', P(k, o), P(k, 0), P(k + 1, 0), P(k + 1, o), undefined, { colour: C.post });
      const [x, z] = onWall(F, a, o);
      B.tri('trim', [x, c, z], P(k, o), P(k + 1, o), undefined, { colour: C.dark });
    }
  }
  box(B, 'sw', s, 29.55, 30.0, 0.45, 0.9, y - 0.3, y + 0.95, C.bin);
}

// The terrace on the south-west corner: a white wall, boards, a round log on short posts as its rail
function buildTerrace(B, colliders) {
  const { terrace: D, wing: W } = K, y = D.deck;
  wall(B, 'wall', 'sw', D.s1, D.t0, D.t1, K.foot, y + 0.35);
  wall(B, 'wall', 'front', D.t0, W.s1, D.s1, K.foot, y + 0.35);
  wall(B, 'wall', 'back', D.t1, W.s1, D.s1, K.foot, y + 0.35);
  box(B, 'front', D.t0, W.s1, D.s1, D.t0 - D.t1, 0, y - 0.1, y, C.deck);
  for (const [kind, plane, a, b] of [['sw', D.s1, D.t0, D.t1], ['front', D.t0, W.s1, D.s1], ['back', D.t1, W.s1, D.s1]]) {
    box(B, kind, plane, a, b, -0.25, 0.04, y + 0.3, y + 0.36, C.frame);
    box(B, kind, plane, a, b, -0.2, 0, D.rail - 0.2, D.rail, C.post);
    const n = Math.max(1, Math.round((b - a) / 2.2));
    for (let i = 0; i <= n; i++) { const s = a + 0.06 + ((b - a - 0.12) * i) / n; box(B, kind, plane, s - 0.03, s + 0.03, -0.13, -0.07, y + 0.36, D.rail - 0.2, C.steel); }
  }
  // before the kiosk: a table with its benches, a closed parasol beside it
  const s = 23, t = 32.2, g = groundHeight(...toWorld(s, t));
  box(B, 'sw', s, t - 0.95, t + 0.95, -0.38, 0.38, g + 0.7, g + 0.76, C.deck);
  for (const o of [-0.75, 0.47]) box(B, 'sw', s, t - 0.95, t + 0.95, o, o + 0.28, g + 0.42, g + 0.47, C.deck);
  for (const k of [-0.7, 0.6]) box(B, 'sw', s, t + k, t + k + 0.1, -0.7, 0.7, g - 0.2, g + 0.42, C.deck), box(B, 'sw', s, t + k, t + k + 0.1, -0.05, 0.05, g + 0.42, g + 0.7, C.deck);
  box(B, 'sw', s + 0.9, t + 1.5, t + 1.56, -0.03, 0.03, g - 0.2, g + 2.9, C.steel);
  box(B, 'sw', s + 0.9, t + 1.4, t + 1.66, -0.13, 0.13, g + 1.0, g + 2.7, C.cloth);
  const { F, at } = face('sw', s + 0.75);
  colliders.push(wallCollider(F, at(t - 0.95), at(t + 0.95), 1.5, g - 0.5, g + 0.8));
}

// The covered way: white posts on low feet with curved braces, a railing of upright bars on the valley side, the
// rafters' ends under a thin roof, the oval sign over its east end
function buildWay(B, colliders) {
  const F = wayFrame(), { half: H, roof: R, post: p, bays } = WAY, posts = wayPosts(), box = (...a) => B.box('trim', ...a);
  const under = (side) => (side > 0 ? R.high : R.low) - R.thick, across = (o) => R.low + ((R.high - R.low) * (o + H)) / (2 * H);
  const yAt = (s, o) => groundHeight(...onWall(F, s, o)), P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  // the roof
  const a = 0, b = F.len, o = H + R.over, [n0, n1] = [across(-o), across(o)];
  B.quad('roof', P(a, o, n1), P(b, o, n1), P(b, -o, n0), P(a, -o, n0));
  B.quad('trim', P(a, -o, n0 - 0.06), P(b, -o, n0 - 0.06), P(b, o, n1 - 0.06), P(a, o, n1 - 0.06), undefined, { colour: C.paint });
  for (const [k, y] of [[o, n1], [-o - 0.03, n0]]) box(F, a, b, k, k + 0.03, y - 0.12, y, C.paint);
  for (const s of [a, b - 0.04]) { const q = (d, k, y) => P(s + d, k, y); for (const d of [0, 0.04]) { const pts = [q(d, -o, n0 - 0.14), q(d, o, n1 - 0.14), q(d, o, n1), q(d, -o, n0)]; B.quad('trim', ...(d ? pts.reverse() : pts), undefined, { colour: C.paint }); } }
  for (let s = 0.2; s < b; s += 0.62) for (const side of [1, -1]) box(F, s, s + 0.07, side > 0 ? H - 0.05 : -o, side > 0 ? o : -H + 0.05, across(side * H) - 0.17, across(side * H) - 0.06, C.paint);
  for (const { s, side } of posts) {
    const g = yAt(s, side * H), y1 = under(side), k = side * H;
    box(F, s - p, s + p, k - p, k + p, g + 0.3, y1, C.paint);
    box(F, s - p - 0.07, s + p + 0.07, k - p - 0.07, k + p + 0.07, g - 0.5, g + 0.32, C.step);
    // (a brace: three short pieces round a quarter of a circle, along the beam both ways and across under the roof)
    const arc = Array.from({ length: 4 }, (_, i) => { const w = (i / 3) * (Math.PI / 2); return [0.75 * (1 - Math.cos(w)), y1 - 0.85 + 0.75 * Math.sin(w)]; });
    for (const dir of [-1, 1]) for (let i = 0; i < 3; i++) {
      const [d0, h0] = arc[i], [d1, h1] = arc[i + 1], e = 0.04;
      const s0 = s + dir * (p + d0), s1 = s + dir * (p + d1);
      if (Math.min(s0, s1) < 0 || Math.max(s0, s1) > b) continue;
      for (const f of [e, -e]) { const q = [P(s0, k + f, h0 - 0.05), P(s1, k + f, h1 - 0.05), P(s1, k + f, h1 + 0.06), P(s0, k + f, h0 + 0.06)]; B.quad('trim', ...((dir > 0) === (f > 0) ? q : q.reverse()), undefined, { colour: C.paint }); }
      const u = [P(s0, k - e, h0 - 0.05), P(s1, k - e, h1 - 0.05), P(s1, k + e, h1 - 0.05), P(s0, k + e, h0 - 0.05)];
      B.quad('trim', ...(dir > 0 ? u : u.reverse()), undefined, { colour: C.paint });
    }
    colliders.push(wallCollider({ ...F, a: onWall(F, 0, k + p) }, s - p, s + p, 2 * p, g - 0.5, y1));
  }
  for (const side of [1, -1]) box(F, 0.1, posts.at(-1).s + 0.35, side * H - 0.07, side * H + 0.07, under(side) - 0.16, under(side), C.paint);
  // the railing on the valley side, bay by bay on the ground's height
  for (let i = 0; i < bays; i++) {
    const s0 = posts[2 * i].s + p, s1 = posts[2 * i + 2].s - p, g = Math.max(yAt(s0, H), yAt(s1, H), yAt((s0 + s1) / 2, H));
    for (const h of [0.14, WAY.rail - 0.07]) box(F, s0, s1, H - 0.035, H + 0.035, g + h, g + h + 0.07, C.paint);
    const n = Math.round((s1 - s0) / 0.16);
    for (let k = 1; k < n; k++) { const s = s0 + ((s1 - s0) * k) / n; box(F, s - 0.02, s + 0.02, H - 0.015, H + 0.015, g + 0.2, g + WAY.rail - 0.06, C.paint); }
    colliders.push(wallCollider({ ...F, a: onWall(F, 0, H + 0.06) }, s0, s1, 0.12, g - 1, g + WAY.rail));
  }
  // the sign, hung across the east end: read from the station, blank white behind
  const E = { a: onWall(F, b - 0.25, H), u: [-F.n[0], -F.n[1]], n: F.u, len: 2 * H }, y = R.low - 1.1;
  B.decal(E, H - 0.8, H + 0.8, 0.02, y, y + 0.83, 'oval');
  B.decal({ a: onWall(F, b - 0.25, -H), u: F.n, n: [-F.u[0], -F.u[1]], len: 2 * H }, H - 0.8, H + 0.8, 0.02, y, y + 0.83, 'oval');
  for (const k of [-0.4, 0.4]) B.box('trim', E, H + k - 0.015, H + k + 0.015, -0.015, 0.015, y + 0.74, R.low, C.steel);
}

/** Builds the station and the covered way into `scene`. Returns { group, colliders } */
export function buildSchatzalpBergstation(scene) {
  const root = new THREE.Group(), colliders = [];
  root.name = 'Bergstation Schatzalp';
  root.userData.terrain = 'absolute';
  cellNo = 0;
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, name: 'Bergstation Schatzalp' }), M = materials();
  buildFront(B);
  buildSides(B);
  buildRoofs(B);
  buildKiosk(B);
  buildTerrace(B, colliders);
  buildWay(B, colliders);
  for (const w of solidWalls()) {
    const { F, at } = face(w.kind, w.plane), [a, b] = [at(w.from), at(w.to)].sort((p, q) => p - q);
    colliders.push(wallCollider(F, a, b, 0.3, K.foot, w.top));
  }
  const L = K.ledge, { F, at } = face('front', -L.out);
  colliders.push(wallCollider(F, at(L.to), at(L.from), L.out, L.y - 6, L.y + 1));
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return { group: root, colliders };
}
