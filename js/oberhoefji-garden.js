import * as THREE from 'three/webgpu';
import { attribute, mix, normalWorld, smoothstep, vec3 } from 'three/tsl';
import { addLevelArea, groundHeight } from './terrain.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder } from './building-kit.js';
import { wallFrame } from './spital-data.js';
import { isWinter, onSeasonChange, snowLies } from './season.js';

// js/oberhoefji-garden.js
// The terrace before the log chalet at Oberhöfji 4 (js/oberhoefji-photo.js), its outlines off swisstopo's aerial picture: a
// level garden on a wall of field stones over the meadow and the Loipe, and a deck of larch boards round the chalet's
// south-west corner. In winter there is a small ice rink on it (the user, 26 December 2026; its size and its place on the
// terrace are a guess), in summer the round pool of the picture. Level for whoever walks on it (js/terrain.js addLevelArea).
export const GARDEN = {
  y: 20.68, ring: [[1743.8, -1681], [1740.5, -1652], [1749.5, -1650.8], [1750.4, -1657], [1751.9, -1676.5], [1752.2, -1681]], walls: [0, 1, 5],
  deck: { y: 20.86, ring: [[1752, -1676.4], [1750.25, -1657], [1760.5, -1656.2], [1760.5, -1660.5], [1755.5, -1660.5], [1756.5, -1676.4]] },
  // (its middle, half its width and length; it lies along the garden's wall)
  rink: { x: 1746.7, z: -1668.6, w: 2.9, l: 6.6 }, pool: { x: 1745.9, z: -1662.6, r: 1.65 }
};
for (const a of [GARDEN, GARDEN.deck]) addLevelArea(a.ring.flat(), a.y);

const STONE = [[0.19, 0.18, 0.16], [0.25, 0.235, 0.205], [0.145, 0.14, 0.13]], LAWN = [0.085, 0.15, 0.035], BOARD = [0.36, 0.2, 0.1], SIDE = [0.16, 0.09, 0.05];
const PLANK = [0.3, 0.18, 0.09], SNOW = [0.8, 0.83, 0.88], DARK = [0.04, 0.04, 0.045], RED = [0.45, 0.03, 0.025], BLUE = [0.05, 0.22, 0.5];

/** The rink's frame: s along it, o across it, from its middle */
const rinkFrame = () => { const { x, z } = GARDEN.rink, [a, b] = GARDEN.ring, l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return wallFrame([x, z], [x + u[0], z + u[1]]); };
const at = (F, s, o, y) => [F.a[0] + F.u[0] * s + F.n[0] * o, y, F.a[1] + F.u[1] * s + F.n[1] * o];
export const rinkCorners = () => { const F = rinkFrame(), { w, l } = GARDEN.rink; return [[-l, -w], [l, -w], [l, w], [-l, w]].map(([s, o]) => { const p = at(F, s, o, 0); return [p[0], p[2]]; }); };

function floor(B, ring, y, colour) {
  for (const t of THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
    const [a, b, c] = t.map((i) => ring[i]), up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0;
    B.tri('trim', ...(up ? [a, b, c] : [a, c, b]).map(([x, z]) => [x, y, z]), undefined, { colour });
  }
}
/** The edges of a ring as frames facing out */
function edges(ring) {
  return ring.map((p, i) => { const q = ring[(i + 1) % ring.length], F = wallFrame(p, q), m = [(p[0] + q[0]) / 2 + F.n[0] * 0.1, (p[1] + q[1]) / 2 + F.n[1] * 0.1]; return inRing(ring, ...m) ? wallFrame(q, p) : F; });
}
export function inRing(ring, x, z) {
  let on = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if ((ring[i][1] > z) !== (ring[j][1] > z) && x < ((ring[j][0] - ring[i][0]) * (z - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) on = !on;
  return on;
}
/** Snow along a line of points { p, n (out) }: `profile`(k, point) its section, [out, height] from the inside out; smooth */
function bank(line, profile, closed, material) {
  const rows = line.map((q, k) => profile(k, q).map(([o, h]) => [q.p[0] + q.n[0] * o, h, q.p[2] + q.n[1] * o])), m = rows[0].length, index = [];
  for (let k = 0; k + (closed ? 0 : 1) < rows.length; k++) for (let i = 0; i + 1 < m; i++) {
    const a = k * m + i, b = ((k + 1) % rows.length) * m + i, [p, q, t] = [rows[k][i], rows[(k + 1) % rows.length][i], rows[(k + 1) % rows.length][i + 1]];
    const up = (q[2] - p[2]) * (t[0] - p[0]) - (q[0] - p[0]) * (t[2] - p[2]) > 0;
    index.push(...(up ? [a, b, b + 1, a, b + 1, a + 1] : [a, b + 1, b, a, a + 1, b + 1]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3)); g.setIndex(index); g.computeVertexNormals();
  const flat = g.toNonIndexed(), mesh = new THREE.Mesh(flat, material); // (indexed draws cost Safari's GPU process: js/quality.js)
  g.dispose(); mesh.name = 'Oberhoefji snow bank';
  return mesh;
}
const box = (B, F, s0, s1, o0, o1, y0, y1, c) => B.box('trim', F, s0, s1, o0, o1, y0, y1, c);

/** Builds the terrace into `scene`; returns { group, colliders } */
export function buildOberhoefjiGarden(scene) {
  const root = new THREE.Group(), colliders = [], { y, ring, walls, deck, rink, pool } = GARDEN;
  root.name = 'Oberhoefji garden'; root.userData.terrain = 'absolute';
  const ground = SIMPLE_SKINS.plain([1, 1, 1], 0.9); // (its colours in the node: with vertexColors they would tint the snow too)
  ground.colorNode = mix(attribute('color', 'vec3'), vec3(0.8, 0.83, 0.88), smoothstep(0.35, 0.6, normalWorld.y).mul(snowLies()));
  const B = new Builder({ name: root.name });
  floor(B, ring, y, LAWN);
  edges(ring).forEach((F, i) => {
    const wall = walls.includes(i), n = Math.max(1, Math.round(F.len / 0.75));
    for (let k = 0; k < n; k++) {
      const s0 = (F.len * k) / n - (wall && !k ? 0.12 : 0), s1 = (F.len * (k + 1)) / n + (wall && k === n - 1 ? 0.12 : 0), p = at(F, (s0 + s1) / 2, 0.6, 0), foot = groundHeight(p[0], p[2]) - 0.6;
      if (!wall) { if (foot < y) B.quad('trim', at(F, s0, 0, foot), at(F, s1, 0, foot), at(F, s1, 0, y), at(F, s0, 0, y), undefined, { colour: LAWN }); continue; }
      // (field stones in courses, each a little out of line, a row of flat ones on top)
      const rows = Math.max(2, Math.round((y - foot) / 0.42));
      for (let r = 0; r < rows; r++) { const j = (k * 7 + r * 5 + i) % 9, h = (y - foot) / rows; B.quad('trim', ...[[s0 + 0.02, r], [s1 - 0.02, r], [s1 - 0.02, r + 1], [s0 + 0.02, r + 1]].map(([s, q]) => at(F, s, 0.06 + j * 0.012, foot + q * h - (q > r ? 0.025 : 0))), undefined, { colour: STONE[j % 3] }); }
      box(B, F, s0, s1, -0.5, 0.16, y - 0.05, y + 0.1 + ((k * 5) % 3) * 0.02, STONE[(k + 1) % 3]);
    }
    if (wall) { B.quad('trim', at(F, 0, 0.03, y - 3), at(F, F.len, 0.03, y - 3), at(F, F.len, 0.03, y), at(F, 0, 0.03, y), undefined, { colour: DARK }); colliders.push(thin(F, 0, F.len, -0.15, 0.3, y - 3, y + 0.12)); }
  });
  floor(B, deck.ring, deck.y, BOARD);
  for (const F of edges(deck.ring)) B.quad('trim', at(F, 0, 0, deck.y - 0.9), at(F, F.len, 0, deck.y - 0.9), at(F, F.len, 0, deck.y), at(F, 0, 0, deck.y), undefined, { colour: SIDE });
  // a table with two benches on the deck's corner
  { const F = wallFrame([1752.6, -1658.6], [1754.6, -1658.45]); box(B, F, 0, 2, -0.4, 0.4, deck.y + 0.7, deck.y + 0.76, PLANK); for (const o of [-0.8, 0.55]) box(B, F, 0, 2, o, o + 0.25, deck.y + 0.4, deck.y + 0.45, PLANK); for (const s of [0.2, 1.7]) box(B, F, s, s + 0.1, -0.75, 0.75, deck.y, deck.y + 0.7, SIDE); }
  root.add(...B.meshes({ trim: ground }));

  // Winter: the ice between low boards, the snow shovelled off it round about, a small goal, the shovel on the boards
  const W = new Builder({ name: 'Oberhoefji rink' }), S = new Builder({ name: 'Oberhoefji pool' }), F = rinkFrame(), { w, l } = rink, ice = y + 0.06;
  const cut = (o, s, c = 0.9) => [[-s + c, -o], [s - c, -o], [s, -o + c], [s, o - c], [s - c, o], [-s + c, o], [-s, o - c], [-s, -o + c]].map(([a, b]) => { const p = at(F, a, b, 0); return [p[0], p[2]]; });
  const iceRing = cut(w, l), banks = [], snow = SIMPLE_SKINS.plain(SNOW, 0.9);
  for (const t of THREE.ShapeUtils.triangulateShape(iceRing.map(([x, z]) => new THREE.Vector2(x, z)), [])) { const p = t.map((i) => [iceRing[i][0], ice, iceRing[i][1]]), up = (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]) > 0; W.tri('ice', ...(up ? p : [p[0], p[2], p[1]])); }
  edges(iceRing).forEach((G) => {
    box(W, G, -0.04, G.len + 0.04, -0.02, 0.05, y, ice + 0.22, PLANK);
  });
  // (a bank of shovelled snow round it: up from the boards, down to the garden)
  const rim = [];
  edges(iceRing).forEach((G) => { const n = Math.max(2, Math.round(G.len / 0.6)); for (let k = 0; k < n; k++) rim.push({ p: at(G, (G.len * (k + 0.5)) / n, 0, 0), n: G.n }); });
  banks.push(bank(rim, (k) => [[0.05, y + 0.12], [0.3, y + 0.16 + 0.13 * Math.abs(Math.sin(k * 1.7))], [0.8 + 0.2 * Math.abs(Math.sin(k * 2.3)), y - 0.02]], true, snow));
  // and the bank against the garden's wall, as the photographs show it from the Loipe: the snow blown and pushed over it
  { const line = [];
    for (const i of [0, 1]) { const G = edges(ring)[i], n = Math.round(G.len / 1.2), rev = Math.hypot(G.a[0] - ring[i][0], G.a[1] - ring[i][1]) > 0.1; for (let k = 0; k <= n; k++) line.push({ p: at(G, (G.len * (rev ? n - k : k)) / n, 0, 0), n: G.n }); }
    banks.push(bank(line, (k, q) => { const out = 2.1 + 0.5 * Math.sin(k * 1.3), foot = groundHeight(q.p[0] + q.n[0] * out, q.p[2] + q.n[1] * out), h = y + 0.3 + 0.1 * Math.sin(k * 2.1); return [[-1.1, y - 0.02], [-0.45, h], [0.35, h - 0.06], [1.2, (h + foot) / 2 + 0.12], [out, foot - 0.08]]; }, false, snow)); }
  const g = l - 0.75; // (the goal at its south end)
  for (const o of [-0.62, 0.57]) { box(W, F, g, g + 0.05, o, o + 0.05, ice, ice + 0.85, RED); box(W, F, g + 0.05, g + 0.45, o, o + 0.04, ice, ice + 0.04, RED); }
  box(W, F, g, g + 0.05, -0.62, 0.62, ice + 0.82, ice + 0.87, RED);
  for (let k = 1; k < 8; k++) box(W, F, g + 0.4, g + 0.41, -0.6 + k * 0.15, -0.59 + k * 0.15, ice, ice + 0.55, SNOW);
  for (let k = 0; k < 4; k++) box(W, F, g + 0.4, g + 0.41, -0.6, 0.6, ice + 0.05 + k * 0.16, ice + 0.06 + k * 0.16, SNOW);
  box(W, F, -2, -0.6, w - 0.45, w - 0.41, ice + 0.02, ice + 0.05, PLANK); box(W, F, -0.6, -0.15, w - 0.65, w - 0.2, ice + 0.01, ice + 0.05, RED); // the shovel
  for (const [s, o] of [[1.6, 0.5], [-2.4, -0.9]]) { box(W, F, s, s + 1.2, o, o + 0.03, ice + 0.01, ice + 0.04, PLANK); box(W, F, s + 1.18, s + 1.22, o, o + 0.28, ice + 0.01, ice + 0.05, DARK); } // two sticks
  const winter = new THREE.Group(), summer = new THREE.Group();
  winter.add(...banks, ...W.meshes({ trim: SIMPLE_SKINS.plain([1, 1, 1], 0.85, 0, { vertexColors: true }), ice: SIMPLE_SKINS.plain([0.5, 0.62, 0.7], 0.12, 0.05) }));
  // Summer: the pool, a blue ring with water in it
  const N = 20, P = (k, r, h) => [pool.x + Math.cos((k / N) * 2 * Math.PI) * r, y + h, pool.z + Math.sin((k / N) * 2 * Math.PI) * r];
  for (let k = 0; k < N; k++) {
    S.quad('trim', P(k + 1, pool.r, 0), P(k, pool.r, 0), P(k, pool.r, 0.76), P(k + 1, pool.r, 0.76), undefined, { colour: BLUE });
    S.quad('trim', P(k + 1, pool.r, 0.76), P(k, pool.r, 0.76), P(k, pool.r - 0.14, 0.76), P(k + 1, pool.r - 0.14, 0.76), undefined, { colour: [0.3, 0.5, 0.7] });
    S.quad('trim', P(k, pool.r - 0.14, 0.62), P(k, pool.r - 0.14, 0.76), P(k + 1, pool.r - 0.14, 0.76), P(k + 1, pool.r - 0.14, 0.62), undefined, { colour: BLUE });
    S.tri('water', [pool.x, y + 0.64, pool.z], P(k + 1, pool.r - 0.14, 0.64), P(k, pool.r - 0.14, 0.64));
  }
  summer.add(...S.meshes({ trim: SIMPLE_SKINS.plain([1, 1, 1], 0.6, 0, { vertexColors: true }), water: SIMPLE_SKINS.plain([0.12, 0.42, 0.62], 0.08, 0.1) }));
  root.add(winter, summer);
  const show = (on) => { winter.visible = on; summer.visible = !on; };
  show(isWinter()); onSeasonChange(show);
  root.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = o.name.endsWith('trim'); } });
  scene.add(root);
  return { group: root, colliders };
}
function thin(F, s0, s1, o0, o1, y0, y1) {
  const p = at(F, (s0 + s1) / 2, (o0 + o1) / 2, 0), hx = (s1 - s0) / 2, hz = (o1 - o0) / 2, cs = F.u[0], sn = -F.u[1], ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: p[0] - ex, maxX: p[0] + ex, minZ: p[2] - ez, maxZ: p[2] + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx: p[0], cz: p[2], hx, hz, cs, sn } };
}
