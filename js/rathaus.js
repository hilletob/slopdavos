import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { float, floor, hash, mix, smoothstep, step, uv, vec3, vertexColor } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, worldNoise } from './building-kit.js';
import { RATHAUS, corniceEdges, groundOutlines, onRoofCorner, onWall, outwardRing, part, wallFrame, walls } from './rathaus-data.js';

export { RATHAUS };

// The Rathaus of Davos rebuilt by hand (js/rathaus-data.js), standing in for its swissBUILDINGS3D volume, which the
// streamed tiles drew as one white block with the town houses' windows: the surveyed volumes in grey-beige roughcast
// over a sage-green plinth, the dark cornice under each roof, the tower a floor over the rest with its flagpole and
// antenna; the windows modelled one by one where the photographs put them (light surrounds, brown sashes, the ground
// floor's barred), the north and east sides' in a guessed row per floor; the entrance with its round-arched window in
// the stepped stone surround, the doors, the name's plate, the flags and the steps; the balcony on the tower, the
// communes' arms hung down its west face; the murals (the figure with the staff and the two dogs, the ibex, the
// crowns over the second floor's windows) painted on. Five meshes: the walls (vertex-coloured roughcast), the roofs,
// the glass, the trim (one vertex-coloured mesh) and the decals (one canvas atlas).

excludeBuildings([RATHAUS.exclude]);
SHOP_EXCLUSIONS.add(RATHAUS.osm); // (its name on the plate over the doors, below)
// (the player's walls on the surveyed volumes, not on OSM's outline, which stood up to 1.1 m off them and left the low
// wing out: js/landmarks.js)
SURVEYED_FOOTPRINTS.set(RATHAUS.osm, groundOutlines());

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const C = {
  plaster: [0.43, 0.4, 0.34], plinth: [0.2, 0.24, 0.2], ledge: [0.16, 0.19, 0.16], cornice: [0.075, 0.05, 0.035],
  surround: [0.5, 0.49, 0.45], reveal: [0.2, 0.19, 0.165], sash: [0.13, 0.05, 0.03], grille: [0.5, 0.5, 0.48],
  stone: [0.46, 0.45, 0.42], step: [0.36, 0.36, 0.34], iron: [0.04, 0.042, 0.045], plate: [0.035, 0.04, 0.045],
  lantern: [0.13, 0.2, 0.15], pole: [0.6, 0.6, 0.6], mast: [0.18, 0.18, 0.19], flowers: [0.42, 0.03, 0.03], box: [0.08, 0.12, 0.05]
};
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.23, 0.225, 0.215], 0.9);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the stock shader with the walls' vertex colours, the glass glowing from dusk on)
    M.wall = SIMPLE_SKINS.plain([1, 1, 1], 0.95, 0, { vertexColors: true });
    M.glass = SIMPLE_SKINS.glow([0.05, 0.06, 0.07], 0.2, 0.3, [1.0, 0.78, 0.5], 0.3);
    return M;
  }
  const glow = nightGlow();
  // Roughcast: the vertex colour, mottled over metres, a grain that fades out by ~25 m (no shimmer)
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.96, metalness: 0 });
    const grain = worldNoise(9).mul(fade(6, 26));
    m.colorNode = vertexColor().rgb.mul(worldNoise(0.35).mul(0.12).add(0.92)).mul(float(1).sub(grain.mul(0.1)));
    M.wall = m;
  }
  // The panes: u = the window's number × 10 + metres across it, v = metres up it. Dark glass with the sky's sheen
  // towards the top, a sheer curtain behind the lower half of some; at night a faint glow behind most and some offices
  // lit, the doors' glass lit
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.08, metalness: 0.6 });
    const U = uv().x, V = uv().y, cell = floor(U.div(10));
    const id = hash(cell.mul(13.7).add(5.1));
    const curtain = step(0.55, id).mul(step(V, 0.85)).mul(0.6);
    const sheen = smoothstep(0.2, 1.6, V).mul(0.06);
    const door = step(9000, cell);
    let c = mix(vec3(0.025, 0.03, 0.036), vec3(0.08, 0.1, 0.12), sheen.mul(10).clamp(0, 1).mul(0.6));
    c = mix(c, vec3(0.42, 0.41, 0.38), curtain);
    m.colorNode = c;
    m.roughnessNode = mix(float(0.08), float(0.6), curtain);
    const lit = litWindow(cell, float(0), 31, { share: 0.3, late: 0.06, tone: twoTones([1.0, 0.8, 0.55], [0.9, 0.92, 1.0], 0.7) });
    m.emissiveNode = lit.mul(mix(float(1), float(0.6), curtain)).add(vec3(0.05, 0.035, 0.02)).add(vec3(0.5, 0.38, 0.22).mul(door)).mul(glow);
    M.glass = m;
  }
  return M;
}

// --- The murals, the lettering, the flags and the arms: one canvas atlas ------------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  figure: [0, 0, 192, 336],
  dog: [192, 0, 320, 160],
  ibex: [192, 160, 320, 200],
  crown: [512, 0, 256, 64],
  plate: [512, 64, 384, 64],
  shield: [896, 64, 64, 80],
  flagCH: [768, 0, 84, 56],
  flagDavos: [852, 0, 84, 56],
  flagGR: [936, 0, 84, 56],
  arms1: [512, 144, 96, 160],
  arms2: [608, 144, 96, 160],
  arms3: [704, 144, 96, 160],
  arms4: [800, 144, 96, 160]
};

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  const ell = (x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };
  const poly = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  const line = (pts, w) => { g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  // The figure: a bearded man in a grey-blue smock on a mound among roses, his left arm out, the staff in his right
  // hand (faint, as the fresco is)
  cell('figure', (w, h) => {
    g.globalAlpha = 0.85;
    g.fillStyle = '#b8b2a4'; ell(96, 312, 86, 22); // the mound
    g.fillStyle = '#8f7a5c'; ell(96, 300, 50, 18);
    g.fillStyle = '#9a5a4c'; for (const [x, y] of [[30, 268], [44, 248], [150, 262], [162, 240], [24, 236], [168, 280]]) ell(x, y, 9, 8);
    g.strokeStyle = '#6f7a5a'; line([[36, 300], [40, 250], [30, 226]], 3); line([[156, 300], [158, 246], [166, 226]], 3);
    g.fillStyle = '#7e8a9c'; poly([[70, 112], [122, 112], [134, 250], [58, 250]]); // the smock
    g.fillStyle = '#6a7486'; poly([[58, 250], [134, 250], [126, 292], [66, 292]]);
    g.fillStyle = '#5a4a3a'; g.fillRect(64, 186, 64, 8); // the belt
    g.fillStyle = '#7e8a9c'; poly([[74, 116], [20, 140], [14, 130], [70, 104]]); // the arm out
    poly([[118, 116], [150, 170], [142, 176], [112, 128]]);
    g.fillStyle = '#c9a98a'; ell(16, 136, 7, 7); ell(150, 176, 7, 7); // the hands
    ell(96, 82, 20, 24); // the head
    g.fillStyle = '#6a5440'; ell(96, 102, 18, 14); ell(96, 64, 20, 10); // beard, hair
    g.strokeStyle = '#7a6448'; line([[160, 40], [148, 300]], 5); // the staff
    g.fillStyle = '#8a8a8a'; poly([[160, 24], [166, 44], [154, 44]]);
  });
  // A dog standing, facing right (the other one mirrored)
  cell('dog', (w, h) => {
    g.globalAlpha = 0.85;
    g.fillStyle = '#c49a58';
    ell(150, 78, 92, 30); // the body
    poly([[228, 70], [262, 30], [286, 36], [276, 70], [244, 92]]); // the neck
    ell(282, 42, 24, 18); poly([[290, 36], [318, 48], [312, 60], [290, 56]]); // head, muzzle
    g.fillStyle = '#a77d42'; poly([[268, 26], [280, 22], [276, 50]]); // the ear
    g.fillStyle = '#c49a58';
    for (const x of [78, 104, 196, 222]) g.fillRect(x, 92, 13, 52);
    g.strokeStyle = '#c49a58'; line([[62, 74], [30, 60], [18, 82]], 9); // the tail
    g.fillStyle = '#9f9c94'; g.fillRect(0, 144, w, 8); // the ground line
  });
  // The ibex leaping, facing right, white with red horns
  cell('ibex', (w, h) => {
    g.globalAlpha = 0.9;
    g.fillStyle = '#ece6da';
    ell(150, 110, 78, 32, -0.25);
    poly([[208, 96], [244, 50], [266, 58], [236, 110]]);
    ell(256, 56, 20, 14, 0.3);
    poly([[90, 126], [36, 170], [26, 160], [80, 112]]); poly([[110, 132], [70, 186], [58, 180], [96, 126]]); // hind legs
    poly([[196, 100], [262, 136], [256, 148], [190, 118]]); poly([[184, 116], [236, 170], [226, 178], [174, 128]]); // forelegs
    g.strokeStyle = '#b4463a'; line([[250, 44], [236, 18], [210, 6], [186, 14]], 7); line([[244, 46], [224, 24], [200, 20]], 5);
    g.strokeStyle = '#8c8678'; g.lineWidth = 3; g.beginPath(); g.ellipse(150, 110, 78, 32, -0.25, 0, Math.PI * 2); g.stroke();
  });
  // A painted crown over a window: a band with a peak and scrolls each side, ochre and grey
  cell('crown', (w, h) => {
    g.globalAlpha = 0.9;
    g.fillStyle = '#c4a46a';
    poly([[10, 58], [246, 58], [232, 40], [170, 36], [146, 16], [128, 4], [110, 16], [86, 36], [24, 40]]);
    g.fillStyle = '#e4dccb'; poly([[34, 52], [222, 52], [206, 44], [162, 42], [128, 18], [94, 42], [50, 44]]);
    g.strokeStyle = '#8f7c58'; g.lineWidth = 4;
    for (const x of [40, 216]) { g.beginPath(); g.arc(x, 46, 10, 0, Math.PI * 1.6); g.stroke(); }
  });
  // The name on its dark plate
  cell('plate', (w, h) => {
    g.fillStyle = '#121518'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ece8de'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 44px Georgia, "Times New Roman", serif';
    g.fillText('RATHAUS', w / 2, h / 2 + 2, w - 40);
  });
  // The Davos arms painted beside the doors: yellow, a blue cross
  const davos = (w, h, shield) => {
    g.fillStyle = '#e8bf1c';
    if (shield) poly([[0, 0], [w, 0], [w, h * 0.6], [w / 2, h], [0, h * 0.6]]); else g.fillRect(0, 0, w, h);
    g.fillStyle = '#1f4fa0';
    g.fillRect(w * 0.42, 0, w * 0.16, h * (shield ? 0.95 : 1)); g.fillRect(0, h * 0.36, w, h * 0.16);
  };
  cell('shield', (w, h) => davos(w, h, true));
  cell('flagDavos', (w, h) => davos(w, h, false));
  cell('flagCH', (w, h) => {
    g.fillStyle = '#d5171c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.fillRect(w * 0.42, h * 0.18, w * 0.16, h * 0.64); g.fillRect(w * 0.28, h * 0.4, w * 0.44, h * 0.2);
  });
  // the canton's flag, simplified: its three parts side by side
  cell('flagGR', (w, h) => {
    g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b1b1b'; g.fillRect(0, 0, w / 6, h); ell(w / 2, h / 2, w / 9, h / 4);
    g.fillStyle = '#1f4fa0'; g.fillRect(w * 2 / 3, 0, w / 3, h);
    g.fillStyle = '#e8bf1c'; g.fillRect(w * 2 / 3, h * 0.42, w / 3, h * 0.16); g.fillRect(w * 0.8, 0, w * 0.07, h);
  });
  // The communes' arms hung down the tower's corner: simple coloured boards, each with a notched foot
  const board = (w, h, field) => {
    g.fillStyle = '#2b2b2b'; poly([[0, 0], [w, 0], [w, h], [w / 2, h - 18], [0, h]]);
    g.fillStyle = field; poly([[4, 4], [w - 4, 4], [w - 4, h - 8], [w / 2, h - 24], [4, h - 8]]);
  };
  cell('arms1', (w, h) => {
    board(w, h, '#b8312a');
    g.fillStyle = '#e8c454'; ell(w / 2, 58, 18, 18);
    g.strokeStyle = '#e8c454'; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; line([[w / 2 + Math.cos(a) * 22, 58 + Math.sin(a) * 22], [w / 2 + Math.cos(a) * 34, 58 + Math.sin(a) * 34]], 4); }
    g.fillStyle = '#3a6ab0'; poly([[4, 112], [w - 4, 104], [w - 4, h - 8], [w / 2, h - 24], [4, h - 8]]);
  });
  cell('arms2', (w, h) => {
    board(w, h, '#2f5f9a');
    g.fillStyle = '#eef0f0'; g.fillRect(4, 4, w - 8, 40);
    g.strokeStyle = '#eef0f0'; g.lineWidth = 9; g.beginPath(); g.arc(w / 2, 92, 22, 0.3, Math.PI * 1.7); g.stroke();
    g.beginPath(); g.arc(w / 2 + 6, 98, 9, 0, Math.PI * 2); g.stroke();
  });
  cell('arms3', (w, h) => {
    board(w, h, '#3d6b45');
    g.fillStyle = '#c8a24a'; g.fillRect(w / 2 - 8, 26, 16, 90); g.fillRect(w / 2 - 28, 50, 56, 14); ell(w / 2, 24, 13, 13);
  });
  cell('arms4', (w, h) => {
    board(w, h, '#f0f0ec');
    g.fillStyle = '#1b1b1b'; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) g.fillRect(4 + i * 22, 6 + j * 26, 22, 26);
    const stripes = ['#e8bf1c', '#1f4fa0'];
    for (let i = 0; i < 4; i++) { g.fillStyle = stripes[i % 2]; poly([[4 + i * 22, 62], [26 + i * 22, 62], [26 + i * 22, h - 8 - (i === 1 || i === 2 ? 14 : 4)], [4 + i * 22, h - 8 - (i === 1 || i === 2 ? 14 : 4)]]); }
  });
  return canvasTexture(c);
}

// --- Geometry helpers ----------------------------------------------------------------------------------------------------
/** A flat panel facing out of a wall: s0–s1 along it, `o` before it, y0–y1 */
function panel(B, F, s0, s1, o, y0, y1, colour, bucket = 'trim', uvs = undefined) {
  const P = (s, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  B.quad(bucket, P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), uvs, { colour });
}
/** A prism standing out of a wall: its face the polygon `pts` ([s, y], counter-clockwise seen from outside) from o0 to o1 */
function prism(B, F, pts, o0, o1, colour) {
  const P = (s, y, o) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  for (let i = 1; i < pts.length - 1; i++) B.tri('trim', P(...pts[0], o1), P(...pts[i], o1), P(...pts[i + 1], o1), undefined, { colour });
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    B.quad('trim', P(...p, o0), P(...q, o0), P(...q, o1), P(...p, o1), undefined, { colour });
  }
}
/** A square rod from p0 to p1 ([x, y, z]), `r` half its side */
function rod(B, p0, p1, r, colour) {
  const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], l = Math.hypot(...d);
  const dn = d.map((v) => v / l);
  let e1 = Math.abs(dn[1]) > 0.9 ? [1, 0, 0] : [dn[2], 0, -dn[0]];
  const l1 = Math.hypot(...e1); e1 = e1.map((v) => (v / l1) * r);
  const e2 = [dn[1] * e1[2] - dn[2] * e1[1], dn[2] * e1[0] - dn[0] * e1[2], dn[0] * e1[1] - dn[1] * e1[0]];
  const corner = (p, a, b) => [p[0] + e1[0] * a + e2[0] * b, p[1] + e1[1] * a + e2[1] * b, p[2] + e1[2] * a + e2[2] * b];
  const ring = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (let i = 0; i < 4; i++) {
    const [a, b] = ring[i], [c, e] = ring[(i + 1) % 4];
    B.quad('trim', corner(p0, a, b), corner(p0, c, e), corner(p1, c, e), corner(p1, a, b), undefined, { colour });
    B.quad('trim', corner(p0, c, e), corner(p0, a, b), corner(p1, a, b), corner(p1, c, e), undefined, { colour });
  }
}
/** The atlas' uv of a cell's corners (left to right, `mirror`ed) */
function cellUV(key, mirror = false) {
  const [ax, ay, aw, ah] = ATLAS[key], [W, H] = ATLAS_SIZE;
  let u0 = ax / W, u1 = (ax + aw) / W;
  if (mirror) [u0, u1] = [u1, u0];
  return { u0, u1, v0: 1 - (ay + ah) / H, v1: 1 - ay / H };
}
/** A flag hanging from its top edge t0 → t1 ([x, y, z]), `h` down, drawn on both sides */
function flag(B, t0, t1, h, key, hang = true) {
  const { u0, u1, v0, v1 } = cellUV(key);
  const b0 = [t0[0], t0[1] - h, t0[2]], b1 = [t1[0], t1[1] - h, t1[2]];
  B.fly(b0, b1, t1, t0, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], { pole: 1, hang });
  B.fly(b1, b0, t0, t1, [[u1, v0], [u0, v0], [u0, v1], [u1, v1]], { pole: -1, hang });
}

let cellNo = 0;
/** A window: its light surround and sill, the reveal's shade, the pane, the brown sashes (and the grille of a barred one) */
function buildWindow(B, F, w) {
  const { s, y, w: wd, h, kind } = w, l = s - wd / 2, r = s + wd / 2, t = y + h;
  if (kind === 'arch') return buildArch(B, F, w);
  const sur = kind === 'small' ? 0.07 : 0.12;
  // the surround and the sill
  B.box('trim', F, l - sur, l, 0, 0.05, y, t + sur, C.surround);
  B.box('trim', F, r, r + sur, 0, 0.05, y, t + sur, C.surround);
  B.box('trim', F, l, r, 0, 0.05, t, t + sur, C.surround);
  B.box('trim', F, l - sur - 0.04, r + sur + 0.04, 0, kind === 'small' ? 0.06 : 0.11, y - 0.09, y, C.surround);
  // the reveal (the shade of a deep-set window: deeper at the top and one side) and the pane
  panel(B, F, l, r, 0.008, y, t, C.reveal);
  const gl = l + 0.05, gr = r - 0.09, gb = y + 0.03, gt = t - 0.12, n = cellNo++;
  panel(B, F, gl, gr, 0.016, gb, gt, null, 'glass', [[n * 10, 0], [n * 10 + gr - gl, 0], [n * 10 + gr - gl, gt - gb], [n * 10, gt - gb]]);
  // the sashes: a frame, the posts (three lights for the wide ones, two for the rest), a transom in the upper third
  const f = 0.055, o = 0.024;
  panel(B, F, gl, gr, o, gb, gb + f, C.sash); panel(B, F, gl, gr, o, gt - f, gt, C.sash);
  panel(B, F, gl, gl + f, o, gb, gt, C.sash); panel(B, F, gr - f, gr, o, gb, gt, C.sash);
  const lights = kind === 'small' ? 1 : ['wide', 'triple', 'barred'].includes(kind) ? 3 : 2;
  for (let k = 1; k < lights; k++) { const x = gl + ((gr - gl) * k) / lights; panel(B, F, x - 0.03, x + 0.03, o, gb, gt, C.sash); }
  if (kind !== 'small' && h > 1.1) { const ty = gt - (gt - gb) * 0.3; panel(B, F, gl, gr, o, ty - 0.03, ty + 0.03, C.sash); }
  // the ground floor's grille, standing out of the reveal
  if (kind === 'barred') {
    const go = 0.1;
    for (let x = l + 0.12; x < r - 0.05; x += 0.2) panel(B, F, x - 0.015, x + 0.015, go, y + 0.02, t, C.grille);
    for (const yy of [y + 0.08, y + h * 0.5, t - 0.04]) panel(B, F, l, r, go, yy - 0.02, yy + 0.02, C.grille);
    B.box('trim', F, l - 0.02, r + 0.02, 0, go, y + h * 0.5 - 0.015, y + h * 0.5 + 0.015, C.grille);
  }
}

// The round-arched window over the entrance: the pane (a rectangle and a half disc), its sashes, the stepped stone
// surround of blocks round the arch and down to the sill
function buildArch(B, F, w) {
  const { s, y, w: wd, h } = w, R = wd / 2, spring = y + h - R, n = cellNo++;
  const segs = 14, arc = (k, r) => { const a = Math.PI - (k / segs) * Math.PI; return [s + Math.cos(a) * r, spring + Math.sin(a) * r]; };
  const gu = (ss, yy) => [n * 10 + ss - (s - R), yy - y];
  const P = (ss, yy, o) => { const [x, z] = onWall(F, ss, o); return [x, yy, z]; };
  panel(B, F, s - R, s + R, 0.008, y, spring, C.reveal);
  B.quad('glass', P(s - R + 0.04, y, 0.016), P(s + R - 0.04, y, 0.016), P(s + R - 0.04, spring, 0.016), P(s - R + 0.04, spring, 0.016),
    [gu(s - R, y), gu(s + R, y), gu(s + R, spring), gu(s - R, spring)]);
  for (let k = 0; k < segs; k++) {
    const p = arc(k, R - 0.04), q = arc(k + 1, R - 0.04);
    B.tri('glass', P(s, spring, 0.016), P(...p, 0.016), P(...q, 0.016), [gu(s, spring), gu(...p), gu(...q)]);
    // the sash along the arch
    const pi = arc(k, R - 0.1), qi = arc(k + 1, R - 0.1);
    B.quad('trim', P(...pi, 0.024), P(...qi, 0.024), P(...q, 0.024), P(...p, 0.024), undefined, { colour: C.sash });
  }
  for (const x of [s - R + 0.04, s - 0.45, s + 0.45, s + R - 0.1]) panel(B, F, x, x + 0.06, 0.024, y, x === s - 0.45 || x === s + 0.45 ? spring + Math.sqrt(R * R - 0.2) - 0.05 : spring, C.sash);
  panel(B, F, s - R + 0.04, s + R - 0.04, 0.024, spring - 0.03, spring + 0.03, C.sash);
  panel(B, F, s - R + 0.04, s + R - 0.04, 0.024, y + 0.02, y + 0.08, C.sash);
  // the surround: blocks round the arch, every other one standing further out, and down the jambs
  const blocks = 13;
  for (let k = 0; k < blocks; k++) {
    const a0 = Math.PI - (k / blocks) * Math.PI + 0.02, a1 = Math.PI - ((k + 1) / blocks) * Math.PI - 0.02;
    const r0 = R + 0.02, r1 = R + (k % 2 ? 0.3 : 0.45);
    const pt = (a, r) => [s + Math.cos(a) * r, spring + Math.sin(a) * r];
    prism(B, F, [pt(a0, r0), pt(a0, r1), pt(a1, r1), pt(a1, r0)].reverse(), 0, 0.1, C.stone);
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const y0 = y + (k * (spring - y)) / 2 + 0.02, y1 = y + ((k + 1) * (spring - y)) / 2 - 0.02, out = k % 2 ? 0.45 : 0.3;
      const a = side < 0 ? s - R - out : s + R + 0.02, b = side < 0 ? s - R - 0.02 : s + R + out;
      B.box('trim', F, a, b, 0, 0.1, y0, y1, C.stone);
    }
  }
  B.box('trim', F, s - R - 0.5, s + R + 0.5, 0, 0.14, y - 0.12, y, C.stone);
}

// --- The parts ------------------------------------------------------------------------------------------------------------
function buildWall(B, W) {
  const F = W.F, P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  const quad = (y0, y1, colour) => B.quad('wall', P(0, y0), P(F.len, y0), P(F.len, y1), P(0, y1), [[0, y0], [F.len, y0], [F.len, y1], [0, y1]], { colour });
  if (W.plinth !== null) {
    quad(W.y0, W.plinth, C.plinth);
    quad(W.plinth, W.y1, C.plaster);
    B.box('trim', F, 0, F.len, 0, 0.05, W.plinth - 0.06, W.plinth + 0.03, C.ledge);
  } else quad(W.y0, W.y1, C.plaster);
  for (const w of W.windows) buildWindow(B, F, w);
}

// The dark cornice under each roof's edge, the roofs
function buildRoofs(B) {
  for (const e of corniceEdges()) B.box('trim', e.F, -0.3, e.F.len + 0.3, -0.05, 0.38, e.top - 0.42, e.top + 0.06, C.cornice);
  for (const p of RATHAUS.parts) flatRoof(B, outwardRing(p.ring), p.top + 0.02);
}

// --- The fronts --------------------------------------------------------------------------------------------------------------
function buildMurals(B, F, front) {
  for (const m of front.murals ?? []) B.decal(F, m.s0, m.s1, 0.012, m.y0, m.y1, m.key, { mirror: !!m.mirror });
  const cr = front.crowns;
  if (cr) {
    for (const s of cr.over) {
      const win = front.windows.find(([ws, wy]) => Math.abs(ws - s) < 0.01 && Math.abs(wy - cr.floor) < 0.01);
      const [w, h] = RATHAUS.kinds[win[2]], half = (cr.width ?? w + 0.5) / 2, y0 = cr.floor + h + 0.14;
      B.decal(F, s - half, s + half, 0.012, y0, y0 + half * 0.5, 'crown');
    }
  }
}

// The entrance: the doors in their stone frame, the plate with the name, the arms beside it, the flags, the lantern over
// the arched window, the steps
function buildEntrance(B, F, E) {
  const s = E.s, f0 = RATHAUS.grids.main[1], half = E.half, top = E.top;
  B.box('trim', F, s - half - 0.2, s - half, 0, 0.12, f0, top + 0.2, C.stone);
  B.box('trim', F, s + half, s + half + 0.2, 0, 0.12, f0, top + 0.2, C.stone);
  B.box('trim', F, s - half - 0.2, s + half + 0.2, 0, 0.12, top, top + 0.2, C.stone);
  panel(B, F, s - half, s + half, 0.004, f0, top, C.reveal);
  const n = 9000 + cellNo++;
  panel(B, F, s - half + 0.12, s + half - 0.12, 0.012, f0 + 0.05, top - 0.1, null, 'glass', [[n * 10, 0], [n * 10 + 2 * half - 0.24, 0], [n * 10 + 2 * half - 0.24, top - f0 - 0.15], [n * 10, top - f0 - 0.15]]);
  for (const x of [s - half + 0.06, s - 0.04, s + 0.04, s + half - 0.06]) panel(B, F, x - 0.05, x + 0.05, 0.02, f0, top, C.iron);
  panel(B, F, s - half, s + half, 0.02, top - 0.12, top, C.iron);
  // the plate
  const [p0, p1, ph] = E.plate;
  B.box('trim', F, s - ph, s + ph, 0, 0.14, p0, p1, C.plate);
  B.decal(F, s - ph + 0.05, s + ph - 0.05, 0.145, p0 + 0.04, p1 - 0.04, 'plate');
  for (const a of E.arms) B.decal(F, a - 0.32, a + 0.32, 0.012, E.armsY[0], E.armsY[1], 'shield');
  // three flags on poles rising out of the plate, fanned
  const at = (ss, o, y) => { const [x, z] = onWall(F, ss, o); return [x, y, z]; };
  for (const [ds, key] of [[-0.55, 'flagGR'], [0, 'flagCH'], [0.55, 'flagDavos']]) {
    const base = at(s + ds, 0.15, p1 + 0.05), tip = at(s + ds * 2.6, 1.5, p1 + 1.35);
    rod(B, base, tip, 0.02, C.pole);
    const t0 = at(s + ds * 1.25, 0.45, p1 + 0.4), t1 = at(s + ds * 2.45, 1.38, p1 + 1.24);
    flag(B, t0, t1, 0.75, key);
  }
  // the lantern on its bracket over the arch
  const ly = 2.95;
  B.box('trim', F, s - 0.03, s + 0.03, 0, 0.62, ly + 0.12, ly + 0.18, C.iron);
  B.box('trim', F, s - 0.2, s + 0.2, 0.4, 0.8, ly - 0.55, ly - 0.05, C.lantern);
  B.box('trim', F, s - 0.26, s + 0.26, 0.34, 0.86, ly - 0.05, ly + 0.05, C.lantern);
  B.box('trim', F, s - 0.08, s + 0.08, 0.52, 0.68, ly - 0.7, ly - 0.55, C.lantern);
  // the steps up from the street, along the front
  const [s0, s1, out] = E.steps;
  let low = Infinity;
  for (let x = s0; x <= s1 + 0.01; x += 0.5) low = Math.min(low, groundHeight(...onWall(F, x, out)));
  const rise = Math.max(0.05, (f0 - (low + 0.05)) / 3);
  // (the deepest the lowest, the top one the doors' level)
  for (let k = 0; k < 3; k++) B.box('trim', F, s0 + k * 0.15, s1 - k * 0.15, 0, (out * (3 - k)) / 3, low - 0.6, f0 - (2 - k) * rise, C.step);
}

// The balcony on the tower's first floor: the stone slab on two brackets, the iron rail, the flower box
function buildBalcony(B, F, b) {
  B.box('trim', F, b.s0, b.s1, 0, b.out, b.y - 0.18, b.y, C.stone);
  for (const s of [b.s0 + 0.25, b.s1 - 0.25]) prism(B, F, [[s - 0.1, b.y - 0.18], [s + 0.1, b.y - 0.18], [s + 0.1, b.y - 0.75], [s - 0.1, b.y - 0.55]].reverse(), 0, b.out - 0.1, C.stone);
  const o = b.out - 0.06, rail = b.y + 1.0;
  panel(B, F, b.s0, b.s1, o, rail - 0.05, rail, C.iron);
  for (let s = b.s0 + 0.05; s < b.s1; s += 0.12) panel(B, F, s, s + 0.02, o, b.y, rail, C.iron);
  for (const s of [b.s0, b.s1 - 0.04]) B.box('trim', F, s, s + 0.04, 0, b.out, rail - 0.05, rail, C.iron);
  B.box('trim', F, b.s0 + 0.1, b.s1 - 0.1, o, o + 0.22, rail - 0.25, rail - 0.05, C.box);
  B.box('trim', F, b.s0 + 0.12, b.s1 - 0.12, o + 0.02, o + 0.2, rail - 0.05, rail + 0.12, C.flowers);
}

// The communes' arms down the tower's west face, each on its bracket
function buildArms(B, F, A) {
  for (const [key, s0, s1, y0, y1] of A.boards) {
    B.decal(F, s0, s1, A.out, y0, y1, key);
    const m = (s0 + s1) / 2;
    B.box('trim', F, m - 0.025, m + 0.025, 0, A.out + 0.05, y1 + 0.02, y1 + 0.07, C.iron);
    B.box('trim', F, s0 + 0.1, s1 - 0.1, A.out - 0.02, A.out + 0.01, y1 - 0.03, y1 + 0.02, C.iron);
  }
}

// The flagpole and the antenna's mast on the tower's roof
function buildMasts(B) {
  const T = part('tower'), y = T.top;
  const P = RATHAUS.pole, [px, pz] = onRoofCorner(P.corner, 'tower', P.inset);
  rod(B, [px, y - 0.2, pz], [px, y + P.height, pz], 0.06, C.pole);
  B.box('trim', wallFrame([px - 0.2, pz], [px + 0.2, pz]), 0, 0.4, -0.2, 0.2, y, y + 0.3, C.mast);
  const front = wallFrame(RATHAUS.fronts.tower.a, RATHAUS.fronts.tower.b), [fw, fh] = P.flag;
  const top = y + P.height - 0.15, t0 = [px, top, pz], t1 = [px + front.u[0] * fw, top, pz + front.u[1] * fw];
  flag(B, t0, t1, fh, 'flagDavos', false); // (on the pole: it flies)
  const A = RATHAUS.antenna, [ax, az] = onRoofCorner(A.corner, 'tower', A.inset);
  rod(B, [ax, y - 0.2, az], [ax, y + A.height, az], 0.05, C.mast);
  for (let k = 1; k <= 4; k++) {
    const yy = y + (A.height * k) / 5;
    rod(B, [ax - 0.4, yy, az], [ax + 0.4, yy, az], 0.02, C.mast);
    rod(B, [ax, yy + 0.4, az - 0.3], [ax, yy + 0.4, az + 0.3], 0.02, C.mast);
  }
}

/**
 * Builds the Rathaus into `scene`. Returns { group, colliders } (no colliders of its own: the walls stand on the
 * surveyed outlines registered above, js/buildings.js; the steps before the doors are low enough to walk through).
 */
export function buildRathaus(scene) {
  const root = new THREE.Group();
  root.name = 'Rathaus';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  cellNo = 0;
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, name: 'Rathaus' }), M = materials();
  for (const W of walls(groundHeight)) {
    buildWall(B, W);
    const front = W.front && RATHAUS.fronts[W.front];
    if (!front) continue;
    buildMurals(B, W.F, front);
    if (front.entrance) buildEntrance(B, W.F, front.entrance);
    if (front.balcony) buildBalcony(B, W.F, front.balcony);
    if (front.arms) buildArms(B, W.F, front.arms);
  }
  buildRoofs(B);
  buildMasts(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('rathaus', { group: root, colliders: [] });
}
