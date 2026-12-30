import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, floor, fract, hash, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, litWindow, nightGlow, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import {
  AO_FOUNDATION, BAY, RIDGE, STOREY, WIN, dormerSpots, fromRidge, groundOutlines, onWall, roofOutlines, roofY, wallPieces, walls
} from './ao-foundation-data.js';

export { AO_FOUNDATION };

// The AO Foundation's research institute rebuilt by hand (js/ao-foundation-data.js), standing in for its
// swissBUILDINGS3D volume, which the streamed tiles drew as a white block with the town houses' windows: one long
// slate roof over a staggered outline, so that every wing ends in a half gable climbing to the roof, dark weathered
// vertical boards over a light plinth, rows of windows in green frames (drawn by the walls' materials from their uv:
// metres along the wall from its middle, metres up the floors' grid; the walls are cut into bays so that no window
// reaches into a gable's slope), glazed stair towers in the notches, triangular dormers and chimneys on the roof, the
// entrance in the south corner under a timber oriel on two white posts, and "AO" in plain letters on the north gable.
// Six meshes: the boards, the plaster, the towers' glass, the roof, the trim (one vertex-coloured mesh) and the
// lettering (one canvas atlas).

excludeBuildings([AO_FOUNDATION.exclude]);
// (the player's walls on the surveyed outline, not on OSM's, which stands up to 1.1 m off it: js/landmarks.js)
SURVEYED_FOOTPRINTS.set(AO_FOUNDATION.osm, groundOutlines());

// v of a wall: metres up the floors' grid (the ground floor's foot at 40 storeys); closed walls carry v − CLOSED
const UP = 40 * STOREY;
const CLOSED = 300 * STOREY;

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const BOARDS = [0.13, 0.088, 0.058], PLASTER = [0.56, 0.54, 0.49], FRAME = [0.07, 0.15, 0.09];
const ROOF = [0.2, 0.2, 0.21];
const GLASS = () => mix(vec3(0.02, 0.028, 0.03), vec3(0.08, 0.1, 0.11), worldNoise(0.08));

// A window per windowed bay and floor: a green frame, a post down its middle and a transom, the panes lit at night (an
// institute: a faint glow behind most, a few lit late)
function windowed(wall, seed) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.88, metalness: 0 });
  const near = fade(20, 70), glow = nightGlow();
  const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: WIN.half });
  // sunk into the wall (js/window-depth.js)
  const sunk = windowDepth({ bu, fv, open, half: WIN.half, lo: WIN.lo, hi: WIN.hi, sill: { half: WIN.half + 0.05, lo: WIN.lo - 0.07, hi: WIN.lo } });
  const frame = sunk.win;
  const pane = sunk.rect(WIN.half - 0.07, WIN.lo + 0.07, WIN.hi - 0.07).mul(open);
  const bars = smoothstep(0.035, 0.02, abs(sunk.u)).max(smoothstep(0.03, 0.017, abs(sunk.v.sub(WIN.hi - 0.45)))).mul(near);
  const sill = sunk.flat(rect(WIN.half + 0.05, WIN.lo - 0.07, WIN.lo).mul(open).mul(near));
  let c = mix(wall, vec3(0.42, 0.42, 0.4), sill);
  c = mix(c, vec3(...FRAME), frame);
  const shiny = pane.mul(float(1).sub(bars));
  c = mix(c, GLASS(), shiny);
  sunk.finish(m, c, vec3(0.42, 0.42, 0.4));
  m.roughnessNode = mix(float(0.88), float(0.12), shiny);
  m.metalnessNode = shiny.mul(0.5);
  const lit = litWindow(bay, storey.add(half.mul(3.3)), seed, { share: 0.3, late: 0.05, tone: twoTones([1.0, 0.78, 0.5], [0.88, 0.92, 1.0], 0.6) });
  m.emissiveNode = lit.add(vec3(0.05, 0.04, 0.03)).mul(shiny).mul(glow.mul(1.1));
  sunk.mirror(m, shiny, bay);
  return m;
}

function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof(ROOF, 0.8);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a window per bay and floor lit at night, js/landmark-buildings.js SIMPLE_SKINS)
    const { windowed: w, glow } = SIMPLE_SKINS;
    M.timber = w(BOARDS, STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.85, 0.35, { bay: BAY, half: WIN.half });
    M.plaster = w(PLASTER.map((c) => c * 0.92), STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.9, 0.35, { bay: BAY, half: WIN.half });
    M.glass = glow([0.06, 0.1, 0.085], 0.15, 0.5, [1.0, 0.86, 0.62], 0.35);
    return M;
  }
  const near = fade(8, 28), U = uv().x;
  // The boards: vertical, 14 cm, each a shade of its own, weathered greyer here and there, the joints fading with distance
  {
    const board = floor(U.div(0.14));
    const joint = smoothstep(0.42, 0.5, abs(fract(U.div(0.14)).sub(0.5))).mul(near);
    const tone = mix(float(0.5), hash(board.mul(13.7)), near);
    const grey = worldNoise(0.12);
    const wood = mix(vec3(...BOARDS), vec3(0.11, 0.1, 0.092), smoothstep(0.45, 0.8, grey));
    const wall = wood.mul(tone.mul(0.3).add(worldNoise(0.4).mul(0.3)).add(0.75)).mul(float(1).sub(joint.mul(0.5)));
    M.timber = windowed(wall, 41);
  }
  // The plinth: light plaster, a little weathered
  M.plaster = windowed(mix(vec3(...PLASTER).mul(0.93), vec3(...PLASTER).mul(1.03), worldNoise(0.3)), 43);
  // The stair towers' glass: square lights 0.6 m apart in green frames, a few lit at night
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.15, metalness: 0.5 });
    const V = uv().y;
    const fu = abs(fract(U.div(0.6)).sub(0.5)), fw = abs(fract(V.div(0.6)).sub(0.5));
    const frame = smoothstep(0.38, 0.42, fu).max(smoothstep(0.38, 0.42, fw)).mul(near.mul(0.7).add(0.3));
    const id = hash(floor(U.div(0.6)).mul(17.1).add(floor(V.div(0.6)).mul(5.3)));
    m.colorNode = mix(mix(vec3(0.06, 0.1, 0.09), vec3(0.14, 0.2, 0.18), id), vec3(...FRAME), frame);
    m.roughnessNode = mix(float(0.15), float(0.6), frame);
    m.metalnessNode = mix(float(0.5), float(0.1), frame);
    // (the stairs lit through the night, faintly)
    m.emissiveNode = vec3(1.0, 0.88, 0.66).mul(float(1).sub(frame)).mul(id.mul(0.25).add(0.2)).mul(step(0.25, id)).mul(nightGlow());
    M.glass = m;
  }
  return M;
}

// --- The lettering: one canvas atlas ------------------------------------------------------------------------------------
const ATLAS_SIZE = [512, 256];
export const ATLAS = { ao: [0, 0, 512, 256] };

function atlasTexture() {
  const { canvas, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  cell('ao', (w, h) => {
    // plain white letters, no logo
    g.fillStyle = '#f2f2ee'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${Math.round(h * 0.86)}px Helvetica, Arial, sans-serif`;
    g.fillText('AO', w / 2, h * 0.54, w - 8);
  });
  return canvasTexture(canvas);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  soffit: [0.3, 0.15, 0.065], fascia: [0.09, 0.09, 0.095], boards: BOARDS, post: [0.6, 0.6, 0.57], frame: FRAME,
  pane: [0.025, 0.035, 0.035], step: [0.3, 0.3, 0.29], chimney: [0.16, 0.16, 0.17], cap: [0.08, 0.08, 0.085], roofEdge: [0.12, 0.12, 0.125]
};

/** A triangle facing `dir` whichever way its corners turn */
function facingTri(B, bucket, a, b, c, dir, uvs, colour = null) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const flip = n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] < 0;
  const t = flip ? [a, c, b] : [a, b, c], q = uvs ? (flip ? [uvs[0], uvs[2], uvs[1]] : uvs) : undefined;
  B.tri(bucket, t[0], t[1], t[2], q, { colour });
}

/** The ground along a wall (0.5 m before it): its highest point, and the highest under a stretch */
function groundAlong(F) {
  let hi = -Infinity;
  for (let s = 0; s <= F.len + 0.01; s += Math.max(0.5, F.len / Math.ceil(F.len / 1.5))) hi = Math.max(hi, groundHeight(...onWall(F, Math.min(s, F.len), 0.5)));
  return hi;
}

// A wall: its pieces (js/ao-foundation-data.js wallPieces), each a quad (a sloping top where it reaches the roof)
function buildWall(B, w) {
  const { F } = w, mid = F.len / 2;
  const hi = groundAlong(F);
  for (const p of wallPieces(w, hi, (s) => groundHeight(...onWall(F, s, 0.5)))) {
    const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
    const u0 = p.s0 - mid, u1 = p.s1 - mid;
    if (p.skin === 'glass') {
      B.quad('glass', P(p.s0, p.y0), P(p.s1, p.y0), P(p.s1, p.y1b), P(p.s0, p.y1a), [[u0, p.y0], [u1, p.y0], [u1, p.y1b], [u0, p.y1a]]);
      continue;
    }
    const v = (y) => y - AO_FOUNDATION.floor + UP - (p.windows ? 0 : CLOSED);
    B.quad(p.skin, P(p.s0, p.y0), P(p.s1, p.y0), P(p.s1, p.y1b), P(p.s0, p.y1a),
      [[u0, v(p.y0)], [u1, v(p.y0)], [u1, v(p.y1b)], [u0, v(p.y1a)]], { half: p.windows ? 999 : 0 });
  }
}

// The roof: the two planes' tops, the soffits under them (the walls end there), the eaves' edges
function buildRoof(B) {
  const T = AO_FOUNDATION.roofT;
  for (const ring of Object.values(roofOutlines())) {
    const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) {
      const pts = [ring[i], ring[j], ring[k]];
      const top = pts.map(([x, z]) => [x, roofY(x, z), z]), under = pts.map(([x, z]) => [x, roofY(x, z) - T, z]);
      facingTri(B, 'roof', ...top, [0, 1, 0], pts.map(([x, z]) => [x * 0.5, z * 0.5]));
      facingTri(B, 'trim', ...under, [0, -1, 0], null, C.soffit);
    }
    // the edges round the eaves and the verges (not along the ridge: the ring's last side)
    const area = ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
    for (let i = 0; i < ring.length - 1; i++) {
      const a = ring[i], b = ring[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      if (l < 0.05) continue;
      // (out of the ring: to the right of a → b for a ring turning clockwise in x–z, else to the left)
      const out = area < 0 ? [-dz / l, 0, dx / l] : [dz / l, 0, -dx / l];
      const ya = roofY(...a), yb = roofY(...b);
      const pa = [a[0], ya - T, a[1]], pb = [b[0], yb - T, b[1]], qa = [a[0], ya + 0.02, a[1]], qb = [b[0], yb + 0.02, b[1]];
      facingTri(B, 'trim', pa, pb, qb, out, null, C.fascia);
      facingTri(B, 'trim', pa, qb, qa, out, null, C.fascia);
    }
  }
  // the ridge's cap
  const R = { a: fromRidge(-AO_FOUNDATION.overhang * 1.35, 0), u: RIDGE.u, n: RIDGE.n };
  const y = AO_FOUNDATION.ridge.y;
  B.box('trim', R, 0, RIDGE.len + AO_FOUNDATION.overhang * 2.7, -0.14, 0.14, y - 0.12, y + 0.1, C.roofEdge);
}

// A triangular dormer: its front (boards round a dark pane) facing down the plane, two roof faces back to the plane
function buildDormer(B, { t, d, side }) {
  const D = AO_FOUNDATION.dormers, sign = Math.sign(d);
  const k = side === 'west' ? AO_FOUNDATION.fall.west : AO_FOUNDATION.fall.east;
  const [cx, cz] = fromRidge(t, d), y = roofY(cx, cz);
  const out = [RIDGE.n[0] * sign, 0, RIDGE.n[1] * sign];
  const at = (tt, dd, yy) => { const [x, z] = fromRidge(tt, dd); return [x, yy, z]; };
  const L = at(t - D.w / 2, d, y), R = at(t + D.w / 2, d, y), top = at(t, d, y + D.h), back = at(t, d - sign * (D.h / k) - sign * 0.05, y + D.h);
  // the roof faces: from the front's slopes back to the plane
  const away = (p) => [p[0] - top[0], 1, p[2] - top[2]];
  facingTri(B, 'roof', L, top, back, away(L), [[0, 0], [0.7, 0.6], [0.7, 0]]);
  facingTri(B, 'roof', R, back, top, away(R), [[0, 0], [0.7, 0], [0.7, 0.6]]);
  // the front: boards, then the pane a little out
  facingTri(B, 'trim', L, R, top, out, null, C.boards);
  const o = (p, f, h) => [p[0] + out[0] * 0.04 + (top[0] - p[0]) * f, p[1] + h, p[2] + out[2] * 0.04 + (top[2] - p[2]) * f];
  facingTri(B, 'trim', o(L, 0.3, 0.14), o(R, 0.3, 0.14), o(top, 0, -0.32), out, null, C.pane);
}

// A chimney: a box from under the plane to over the ridge, a cap
function buildChimney(B, [t, d]) {
  const Ch = AO_FOUNDATION.chimney, h = Ch.side / 2;
  const R = { a: fromRidge(t, d), u: RIDGE.u, n: RIDGE.n };
  let low = Infinity;
  for (const [s, o] of [[-h, -h], [h, -h], [h, h], [-h, h]]) low = Math.min(low, roofY(...onWall(R, s, o)));
  const y1 = AO_FOUNDATION.ridge.y + Ch.over;
  B.box('trim', R, -h, h, -h, h, low - 0.3, y1, C.chimney);
  B.box('trim', R, -h - 0.08, h + 0.08, -h - 0.08, h + 0.08, y1, y1 + 0.12, C.cap);
}

// The entrance in the south corner: the oriel of boards on the first floors, the two white posts under its front, the
// glazed door, the step
function buildEntrance(B, colliders) {
  const E = AO_FOUNDATION.entrance, w = walls()[E.wall], F = w.F, O = E.oriel;
  const P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  // the oriel: its front and ends in the boards (closed), its underside and top in the trim
  const v = (y) => y - AO_FOUNDATION.floor + UP - CLOSED;
  const face = (s0, o0, s1, o1) => B.quad('timber', P(s0, o0, O.y0), P(s1, o1, O.y0), P(s1, o1, O.y1), P(s0, o0, O.y1),
    [[s0, v(O.y0)], [s1, v(O.y0)], [s1, v(O.y1)], [s0, v(O.y1)]], { half: 0 });
  face(O.from, O.out, O.to, O.out);
  face(O.from, 0, O.from, O.out);
  face(O.to, O.out, O.to, 0);
  B.box('trim', F, O.from - 0.05, O.to + 0.05, 0, O.out + 0.05, O.y0 - 0.12, O.y0, C.soffit);
  B.box('trim', F, O.from - 0.08, O.to + 0.08, 0, O.out + 0.1, O.y1, O.y1 + 0.12, C.fascia);
  // the door and its step
  const [d0, d1] = E.door, dm = (d0 + d1) / 2;
  let g = -Infinity;
  for (const s of [d0, dm, d1]) g = Math.max(g, groundHeight(...onWall(F, s, 0.6)));
  B.box('trim', F, d0 - 0.4, d1 + 0.4, 0, 1.3, g - 0.5, g + 0.12, C.step);
  const y0 = g + 0.12, y1 = y0 + E.doorH;
  B.box('trim', F, d0, d1, 0, 0.06, y0, y1, C.frame);
  for (const [a, b] of [[d0 + 0.08, dm - 0.04], [dm + 0.04, d1 - 0.08]]) B.box('trim', F, a, b, 0.06, 0.08, y0 + 0.08, y1 - 0.5, C.pane);
  B.box('trim', F, d0 + 0.08, d1 - 0.08, 0.06, 0.08, y1 - 0.42, y1 - 0.08, C.pane);
  // the posts: from the ground to the oriel's underside, colliders of their own (they stand free of the walls)
  for (const s of E.posts) {
    const o = O.out - E.post - 0.04, [x, z] = onWall(F, s, o), gp = groundHeight(x, z);
    B.box('trim', F, s - E.post, s + E.post, o - E.post, o + E.post, gp - 0.3, O.y0 - 0.12, C.post);
    colliders.push(obb(x, z, E.post + 0.03, E.post + 0.03, F.u[0], -F.u[1], gp - 0.3, O.y0));
  }
}

/** A thin oriented box collider at world heights (js/buildings.js): its middle, half sizes, the long axis (cs, −sn) */
function obb(cx, cz, hx, hz, cs, sn, y0, y1) {
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}

/**
 * Builds the AO Foundation's institute into `scene`. Returns { group, colliders }: the walls stand on the surveyed
 * outline (registered above for js/buildings.js); the colliders are the entrance's two posts.
 */
export function buildAoFoundation(scene) {
  const root = new THREE.Group();
  root.name = 'AO Foundation';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: ['timber', 'plaster'], name: 'AO Foundation' }), M = materials();
  const colliders = [];
  for (const w of walls()) buildWall(B, w);
  buildRoof(B);
  for (const spot of dormerSpots()) buildDormer(B, spot);
  for (const c of AO_FOUNDATION.chimneys) buildChimney(B, c);
  buildEntrance(B, colliders);
  // "AO" on the north gable's west face
  const Lt = AO_FOUNDATION.lettering;
  B.decal(walls()[Lt.wall].F, Lt.from, Lt.to, 0.03, Lt.y0, Lt.y1, 'ao');
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('ao-foundation', { group: root, colliders });
}

