import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, floor, fract, hash, mix, smoothstep, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, worldNoise } from './building-kit.js';
import {
  LANGLAUFZENTRUM, WALLS, BOARDS, FLOOR, TOP, SOFFIT, BASE, deckEdge, footprint, frameOf, onWall, openings, outwardRing, pointInRing, wallFrame
} from './langlaufzentrum-data.js';

export { LANGLAUFZENTRUM };

// The Langlaufzentrum Dario Cologna rebuilt by hand (js/langlaufzentrum-data.js), standing in for its swissBUILDINGS3D
// volume, which the streamed tiles drew as a white block with the town houses' windows: the surveyed block clad in
// vertical larch boards over a dark plinth, the flat roof's slab with its timber fascia and soffit, a row of three-light
// windows in timber frames upstairs, the two high windows and the deck under the long canopy on timber brackets on the
// west front (the door, a window, the glazed fronts of the shop and the bar), the three garage doors under a lean-to on
// the north end, the small deep-set windows and the side door on the east, the name on a pale board under the west
// eave and on the east wall by the car park, the deck's railing and the trail map's board. Five meshes: the walls (the
// boards drawn by their material from uv: metres along a wall, metres over the floor), the roofs (the block's and the
// canopies'), the glass (lit at night, most of it faintly: the centre is shut), the trim (one vertex-coloured mesh) and
// the lettering (one canvas atlas).

excludeBuildings(LANGLAUFZENTRUM.exclude);
// (the player's walls on the surveyed block, not on OSM's outline, which takes in the deck: js/landmarks.js)
SURVEYED_FOOTPRINTS.set(LANGLAUFZENTRUM.osm, [footprint()]);

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const TIMBER = [0.34, 0.2, 0.095];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.27, 0.27, 0.26], 0.85);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, the panes lit at night, js/landmark-buildings.js SIMPLE_SKINS)
    M.walls = SIMPLE_SKINS.plain(TIMBER, 0.85);
    M.glass = SIMPLE_SKINS.glow([0.05, 0.06, 0.07], 0.2, 0.3, [1.0, 0.78, 0.5], 0.3);
    return M;
  }
  const U = uv().x, V = uv().y;
  const near = fade(8, 28), mid = fade(40, 160);
  // The larch: boards 15 cm wide, each a tone of its own, a dark joint between them (fading out with distance); greyer
  // patches over the wall, the boards a little darker towards the plinth where the snow splashes
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
    const W = 0.15;
    const board = floor(U.div(W));
    const tone = hash(board.mul(17.3).add(floor(V.div(2.9)).mul(5.1)));
    const joint = smoothstep(0.4, 0.5, abs(fract(U.div(W)).sub(0.5))).mul(near).mul(0.4);
    const grey = worldNoise(0.25).mul(0.35).mul(mid.mul(0.5).add(0.5));
    let c = vec3(...TIMBER).mul(mix(float(1), tone.mul(0.22).add(0.89), near));
    c = mix(c, vec3(0.2, 0.17, 0.14), grey.mul(0.5));
    c = c.mul(float(1).sub(smoothstep(1.2, 0.0, V).mul(0.15))).mul(float(1).sub(joint));
    m.colorNode = c;
    M.walls = m;
  }
  // The panes: dark, the sky in them here and there; at night a faint glow behind most, a few lit (uv: the window's
  // number)
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.06, metalness: 0.6 });
    const n = floor(U);
    m.colorNode = mix(vec3(0.025, 0.032, 0.04), vec3(0.1, 0.13, 0.16), worldNoise(0.06).mul(hash(n.mul(7.7)).mul(0.6).add(0.4)));
    const lit = litWindow(n, floor(V), 43, { share: 0.22, late: 0.06, tone: twoTones([1.0, 0.74, 0.44], [0.9, 0.92, 1.0], 0.8) });
    m.emissiveNode = lit.add(vec3(0.05, 0.035, 0.02)).mul(nightGlow());
    M.glass = m;
  }
  return M;
}

// --- The lettering and the trail map: one canvas atlas -------------------------------------------------------------------
const ATLAS_SIZE = [1024, 256];
export const ATLAS = {
  west: [0, 0, 1024, 64],
  east: [0, 72, 512, 128],
  map: [528, 72, 256, 183]
};
const INK = '#2a251d', BOARD = '#e3d9aa';

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const board = (w, h) => { g.fillStyle = BOARD; g.fillRect(0, 0, w, h); g.strokeStyle = '#8c8060'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3); };
  cell('west', (w, h) => {
    board(w, h);
    g.fillStyle = INK; g.font = 'bold 44px Helvetica, Arial, sans-serif';
    g.fillText('LANGLAUFZENTRUM   DARIO COLOGNA', w / 2, h / 2 + 2, w - 40);
  });
  cell('east', (w, h) => {
    board(w, h);
    g.fillStyle = INK; g.font = 'bold 46px Helvetica, Arial, sans-serif';
    g.fillText('LANGLAUFZENTRUM', w / 2, h * 0.3 + 2, w - 30);
    g.fillText('DARIO COLOGNA', w / 2, h * 0.72 + 2, w - 30);
  });
  // The trail map: the valley in snow under the mountains, the trails as coloured lines, a plain title
  cell('map', (w, h) => {
    g.fillStyle = '#f2f4f6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d4f8c'; g.fillRect(0, 0, w, 30);
    g.fillStyle = '#ffffff'; g.font = 'bold 20px Helvetica, Arial, sans-serif'; g.fillText('LOIPEN', w / 2, 16, w - 20);
    g.fillStyle = '#9fc3e6'; g.fillRect(6, 34, w - 12, 60);
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(6, 94);
    [[30, 52], [62, 70], [96, 40], [130, 66], [168, 46], [206, 72], [w - 6, 50], [w - 6, 94]].forEach(([x, y]) => g.lineTo(x, y));
    g.fill();
    g.fillStyle = '#e6ece9'; g.fillRect(6, 94, w - 12, h - 110);
    g.lineWidth = 3;
    [['#d33a2f', 120], ['#2f7bd3', 138], ['#2f9b4a', 156]].forEach(([col, y], i) => {
      g.strokeStyle = col; g.beginPath(); g.moveTo(14, y);
      for (let x = 14; x <= w - 14; x += 12) g.lineTo(x, y + Math.sin(x / (22 + i * 6)) * 8);
      g.stroke();
    });
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  timber: TIMBER, soffit: [0.36, 0.22, 0.11], fascia: [0.3, 0.175, 0.085], cap: [0.12, 0.12, 0.12], plinth: [0.06, 0.055, 0.05],
  frame: [0.17, 0.095, 0.045], sill: [0.28, 0.28, 0.27], door: [0.3, 0.18, 0.085], handle: [0.5, 0.5, 0.5], garage: [0.36, 0.36, 0.35],
  groove: [0.22, 0.22, 0.21], board: [0.62, 0.58, 0.4], deck: [0.22, 0.13, 0.07], skirt: [0.14, 0.08, 0.045], rail: [0.3, 0.18, 0.09],
  post: [0.42, 0.43, 0.44], panel: [0.08, 0.09, 0.1]
};

const P = (F, s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
const cross = (a, b, d) => {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// A quad (or a triangle) facing `dir`, whichever way its corners were given
function facing(B, bucket, pts, dir, uvs, opt = {}) {
  const n = cross(pts[0], pts[1], pts[pts.length - 1]);
  let p = pts, t = uvs;
  if (dot(n, dir) < 0) { p = [...pts].reverse(); t = uvs && [...uvs].reverse(); }
  if (p.length === 4) B.quad(bucket, p[0], p[1], p[2], p[3], t || [[0, 0], [1, 0], [1, 1], [0, 1]], opt);
  else B.tri(bucket, p[0], p[1], p[2], t || [[0, 0], [1, 0], [0, 1]], opt);
}

// The highest and lowest ground along a wall from s0 to s1, `out` m before it
export function groundAlong(F, s0 = 0, s1 = F.len, out = 0.5) {
  let lo = Infinity, hi = -Infinity;
  const n = Math.max(1, Math.ceil((s1 - s0) / 0.5));
  for (let k = 0; k <= n; k++) { const y = groundHeight(...onWall(F, s0 + ((s1 - s0) * k) / n, out)); lo = Math.min(lo, y); hi = Math.max(hi, y); }
  return { lo, hi };
}

/** The deck's boards: 10 cm over the highest ground under them (the terrain rises 0.6 m under its middle) */
export function deckTop() {
  const ring = LANGLAUFZENTRUM.deck.ring;
  let hi = FLOOR + LANGLAUFZENTRUM.deck.lift - 0.1;
  const xs = ring.map((q) => q[0]), zs = ring.map((q) => q[1]);
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.5) {
    for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.5) if (pointInRing(ring, x, z)) hi = Math.max(hi, groundHeight(x, z));
  }
  for (const q of ring) hi = Math.max(hi, groundHeight(...q));
  return hi + 0.1;
}

// The walls: one face each from under the ground to the eave's underside, the plinth before them
function buildWalls(B) {
  for (const wall of Object.keys(WALLS)) {
    const F = frameOf(wall);
    facing(B, 'walls', [P(F, 0, 0, BASE), P(F, F.len, 0, BASE), P(F, F.len, 0, SOFFIT), P(F, 0, 0, SOFFIT)], [F.n[0], 0, F.n[1]],
      [[0, BASE - FLOOR], [F.len, BASE - FLOOR], [F.len, SOFFIT - FLOOR], [0, SOFFIT - FLOOR]]);
    const { hi } = groundAlong(F);
    B.box('trim', F, -0.025, F.len + 0.025, 0, 0.025, BASE, Math.max(FLOOR, hi) + 0.3, C.plinth);
  }
}

// The openings: timber frames with their panes and posts, the sills; the doors' leaves; the garage doors
let paneNo = 0;
function buildOpenings(B) {
  const deck = deckTop();
  for (const wall of Object.keys(WALLS)) {
    const F = frameOf(wall);
    for (const op of openings(wall)) {
      let y0 = FLOOR + op.y0, y1 = FLOOR + op.y1;
      if (op.ground) {
        // (a door from the deck on the west, from the ground before it elsewhere)
        const foot = wall === 'west' ? deck : Math.max(FLOOR, groundAlong(F, op.s0, op.s1).hi) + 0.03;
        y1 = foot + (op.y1 - op.y0); y0 = foot;
      }
      const { s0, s1 } = op;
      if (op.kind === 'garage') {
        B.box('trim', F, s0 - 0.12, s1 + 0.12, 0, 0.05, y0, y1 + 0.12, C.frame);
        B.box('trim', F, s0, s1, 0.05, 0.08, y0, y1, C.garage);
        for (let k = 1; k < 6; k++) { const y = y0 + ((y1 - y0) * k) / 6; B.box('trim', F, s0 + 0.04, s1 - 0.04, 0.08, 0.095, y - 0.02, y + 0.02, C.groove); }
        continue;
      }
      if (op.kind === 'door') {
        B.box('trim', F, s0 - 0.1, s1 + 0.1, 0, 0.05, y0, y1 + 0.1, C.frame);
        B.box('trim', F, s0, s1, 0.05, 0.08, y0, y1, C.door);
        B.box('trim', F, s1 - 0.2, s1 - 0.12, 0.08, 0.14, y0 + 0.95, y0 + 1.15, C.handle);
        continue;
      }
      // a window, or the glazed fronts under the canopy
      const f = op.kind === 'glazing' ? 0.1 : 0.08;
      B.box('trim', F, s0 - f, s1 + f, 0, 0.05, y0 - f, y1 + f, C.frame);
      const no = paneNo++ + 0.5;
      facing(B, 'glass', [P(F, s0, 0.055, y0), P(F, s1, 0.055, y0), P(F, s1, 0.055, y1), P(F, s0, 0.055, y1)], [F.n[0], 0, F.n[1]],
        [[no, 0.5], [no, 0.5], [no, 0.5], [no, 0.5]]);
      for (let k = 1; k < op.lights; k++) { const s = s0 + ((s1 - s0) * k) / op.lights; B.box('trim', F, s - 0.04, s + 0.04, 0.05, 0.09, y0, y1, C.frame); }
      if (op.kind === 'glazing') B.box('trim', F, s0, s1, 0.05, 0.09, y0 + 0.75, y0 + 0.82, C.frame); // (the rail behind the deck's benches)
      B.box('trim', F, s0 - f - 0.04, s1 + f + 0.04, 0, 0.13, y0 - f - 0.06, y0 - f, C.sill);
    }
  }
}

// The roof's slab: its top, the fascia round it with a metal cap, the soffit from the walls out to its edge
function buildRoof(B) {
  const eave = LANGLAUFZENTRUM.eave, inner = footprint();
  flatRoof(B, eave, TOP);
  const ring = outwardRing(eave);
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]), len = F.len;
    B.box('trim', F, -0.04, len + 0.04, 0, 0.05, SOFFIT, TOP, C.fascia);
    B.box('trim', F, -0.06, len + 0.06, -0.05, 0.07, TOP, TOP + 0.05, C.cap);
  }
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, y = SOFFIT;
    facing(B, 'trim', [[inner[i][0], y, inner[i][1]], [inner[j][0], y, inner[j][1]], [eave[j][0], y, eave[j][1]], [eave[i][0], y, eave[i][1]]], [0, -1, 0], null, { colour: C.soffit });
  }
}

// A timber plate in the wall's plane across it (a bracket): its outline pts ([o, y]) at s, `half` thick
function plate(B, F, s, pts, half, colour) {
  const opt = { colour };
  const W = (q, ds) => P(F, s + ds, q[0], q[1]);
  facing(B, 'trim', pts.map((q) => W(q, half)), [F.u[0], 0, F.u[1]], null, opt);
  facing(B, 'trim', pts.map((q) => W(q, -half)), [-F.u[0], 0, -F.u[1]], null, opt);
  const co = pts.reduce((t, q) => t + q[0], 0) / pts.length, cy = pts.reduce((t, q) => t + q[1], 0) / pts.length;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    // (the edge's normal in the plate's plane, away from its middle)
    let no = q[1] - p[1], ny = -(q[0] - p[0]);
    if (no * ((p[0] + q[0]) / 2 - co) + ny * ((p[1] + q[1]) / 2 - cy) < 0) { no = -no; ny = -ny; }
    facing(B, 'trim', [W(p, -half), W(q, -half), W(q, half), W(p, half)], [F.n[0] * no, ny, F.n[1] * no], null, opt);
  }
}

// The canopies: a slab falling away from the wall, its top a roof (snow in winter), the fascia on its edge, the brackets
function buildCanopies(B) {
  for (const c of LANGLAUFZENTRUM.canopies) {
    const F = frameOf(c.wall), t = 0.22;
    const yW = FLOOR + c.atWall, yE = FLOOR + c.atEdge, under = (o) => yW - t + ((yE - yW) * o) / c.out;
    const corner = (s, o, dy = 0) => P(F, s, o, yW + ((yE - yW) * o) / c.out + dy);
    facing(B, 'roof', [corner(c.s0, 0), corner(c.s1, 0), corner(c.s1, c.out), corner(c.s0, c.out)], [0, 1, 0],
      [[c.s0, 0], [c.s1, 0], [c.s1, c.out], [c.s0, c.out]]);
    facing(B, 'trim', [corner(c.s0, 0, -t), corner(c.s1, 0, -t), corner(c.s1, c.out, -t), corner(c.s0, c.out, -t)], [0, -1, 0], null, { colour: C.soffit });
    for (const [s, d] of [[c.s0, -1], [c.s1, 1]]) facing(B, 'trim', [corner(s, 0, -t), corner(s, c.out, -t), corner(s, c.out), corner(s, 0)], [F.u[0] * d, 0, F.u[1] * d], null, { colour: C.fascia });
    B.box('trim', F, c.s0 - 0.03, c.s1 + 0.03, c.out - 0.01, c.out + 0.04, yE - 0.32, yE + 0.03, C.fascia);
    for (const s of c.brackets) plate(B, F, s, [[0, under(0) - 1.3], [0, under(0)], [c.out - 0.3, under(c.out - 0.3)], [c.out - 0.3, under(c.out - 0.3) - 0.22]], 0.07, C.timber);
  }
}

// The deck: its boards a little over the ground, the skirt under its open edges, the railing on its outer edge
function buildDeck(B) {
  const top = deckTop(), ring = LANGLAUFZENTRUM.deck.ring;
  flatRoof(B, ring, top, { bucket: 'trim', colour: C.deck });
  const cx = ring.reduce((t, q) => t + q[0], 0) / ring.length, cz = ring.reduce((t, q) => t + q[1], 0) / ring.length;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    if (i === 1) continue; // (the edge along the wall)
    const low = Math.min(groundHeight(...a), groundHeight(...b), top) - 0.4;
    const mx = (a[0] + b[0]) / 2 - cx, mz = (a[1] + b[1]) / 2 - cz;
    facing(B, 'trim', [[a[0], low, a[1]], [b[0], low, b[1]], [b[0], top, b[1]], [a[0], top, a[1]]], [mx, 0, mz], null, { colour: C.skirt });
  }
  const E = deckEdge(), h = LANGLAUFZENTRUM.railHeight, colliders = [];
  for (const [r0, r1] of LANGLAUFZENTRUM.rails) {
    B.box('trim', E, r0, r1, -0.22, -0.1, top + h - 0.08, top + h, C.rail);
    B.box('trim', E, r0, r1, -0.2, -0.17, top + 0.35, top + 0.55, C.rail);
    const n = Math.max(1, Math.round((r1 - r0) / 1.3));
    for (let k = 0; k <= n; k++) { const s = r0 + ((r1 - r0) * k) / n; B.box('trim', E, s - 0.05, s + 0.05, -0.2, -0.1, top, top + h - 0.08, C.rail); }
    colliders.push(wallBox(E, r0, r1, -0.26, -0.06, top - 0.4, top + h));
  }
  return colliders;
}

// The trail map's board on two posts before the west front
function buildMapBoard(B) {
  const M = LANGLAUFZENTRUM.mapBoard, F = frameOf('west'), s0 = M.s - M.w / 2, s1 = M.s + M.w / 2;
  const ground = groundHeight(...onWall(F, M.s, M.out));
  B.box('trim', F, s0, s1, M.out - 0.05, M.out, FLOOR + M.y0, FLOOR + M.y1, C.panel);
  B.decal(F, s0 + 0.03, s1 - 0.03, M.out + 0.005, FLOOR + M.y0 + 0.03, FLOOR + M.y1 - 0.03, 'map');
  for (const s of [s0 - 0.04, s1 + 0.04]) B.box('trim', F, s - 0.04, s + 0.04, M.out - 0.09, M.out - 0.01, ground - 0.3, FLOOR + M.y1 + 0.08, C.post);
  return [wallBox(F, s0 - 0.1, s1 + 0.1, M.out - 0.12, M.out + 0.04, ground - 0.3, FLOOR + M.y1 + 0.08)];
}

// The name boards: a pale board, the lettering on it
function buildBoards(B) {
  for (const b of BOARDS) {
    const F = frameOf(b.wall);
    B.box('trim', F, b.s0, b.s1, 0, 0.035, FLOOR + b.y0, FLOOR + b.y1, C.board);
    B.decal(F, b.s0, b.s1, 0.04, FLOOR + b.y0, FLOOR + b.y1, b.key);
  }
}

// --- Colliders -------------------------------------------------------------------------------------------------------------
// A thin box along frame F from s0 to s1, from o0 to o1 out of its line, y0–y1 (world heights)
function wallBox(F, s0, s1, o0, o1, y0, y1) {
  const [x, z] = onWall(F, (s0 + s1) / 2, (o0 + o1) / 2), hx = (s1 - s0) / 2, hz = (o1 - o0) / 2, cs = F.u[0], sn = -F.u[1];
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: x - ex, maxX: x + ex, minZ: z - ez, maxZ: z + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx: x, cz: z, hx, hz, cs, sn } };
}

/**
 * Builds the Langlaufzentrum into `scene`. Returns { group, colliders }: the deck's railing and the map's board (the
 * block's walls are js/buildings.js', on the surveyed outline registered above; the deck is a step high).
 */
export function buildLanglaufzentrum(scene) {
  const root = new THREE.Group();
  root.name = 'Langlaufzentrum';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, name: 'Langlaufzentrum' }), M = materials();
  paneNo = 0;
  buildWalls(B);
  buildOpenings(B);
  buildRoof(B);
  buildCanopies(B);
  const colliders = [...buildDeck(B), ...buildMapBoard(B)];
  buildBoards(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('langlaufzentrum', { group: root, colliders });
}
