import * as THREE from 'three/webgpu';
import { float, floor, fract, hash, mix, smoothstep, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { NEWER_THAN_SWISSBUILDINGS } from './buildings.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, fade, flatRoof, worldNoise } from './building-kit.js';
import { SOLARIA, VIEWS, heights, onWall, outwardRing, pointInRing, walls } from './solariapark-data.js';

export { SOLARIA, VIEWS };

// The houses of the Solariapark, new in 2025, after the user's photograph (js/solariapark-data.js): swisstopo does not
// have them yet and js/buildings.js drew them from their OpenStreetMap footprints as plain boxes (they keep their walls
// for the player). White render; on each narrow front a two-storey bay of fresh larch boards (upright, drawn by the
// boards' material from their uv) with its windows, beside it a tall window below and a balcony of larch slats above;
// windows in the free side walls; a flat roof with a white edge and rows of solar panels. Five meshes: the render, the
// boards, the roof, the trim (vertex colours) and the glass.

for (const h of SOLARIA.houses) NEWER_THAN_SWISSBUILDINGS.delete(h.id);

const S = SOLARIA;
const RENDER = [0.64, 0.64, 0.62], LARCH = [0.46, 0.31, 0.16];
const C = {
  edge: [0.66, 0.66, 0.64], frame: [0.1, 0.105, 0.11], slab: [0.5, 0.34, 0.18], slat: [0.52, 0.35, 0.18],
  panel: [0.03, 0.04, 0.075], plinth: [0.28, 0.28, 0.27], soffit: [0.42, 0.28, 0.14]
};
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.3, 0.3, 0.29], 0.9);
  M.trim = SIMPLE_SKINS.plain([1, 1, 1], 0.8, 0.02, { vertexColors: true });
  M.glass = SIMPLE_SKINS.glow([0.085, 0.095, 0.105], 0.08, 0.4, [1.0, 0.82, 0.58], 0.3);
  if (QUALITY.simpleMaterials) { M.render = SIMPLE_SKINS.plain(RENDER, 0.9); M.boards = SIMPLE_SKINS.plain(LARCH, 0.85); return M; }
  M.render = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
  M.render.colorNode = vec3(...RENDER).mul(mix(float(0.96), float(1.03), worldNoise(0.5)));
  // upright boards 0.14 m wide, each its own shade, a fine joint between them
  M.boards = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
  const far = fade(40, 140), U = uv().x, fb = fract(U.div(0.14));
  const shade = hash(floor(U.div(0.14)).mul(11.3)).mul(0.3).add(0.85);
  const joint = smoothstep(0.08, 0.0, fb).add(smoothstep(0.92, 1.0, fb)).mul(0.35).mul(far);
  M.boards.colorNode = vec3(...LARCH).mul(mix(float(1), shade, far)).mul(float(1).sub(joint)).mul(mix(float(0.94), float(1.05), worldNoise(0.3)));
  return M;
}

/** A box in a wall's frame with only the faces that are seen: f front, e ends, t top, u underside */
function pbox(B, F, s0, s1, o0, o1, y0, y1, colour, faces = 'fetu', bucket = 'trim') {
  const P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; }, opt = colour ? { colour } : {};
  const uvs = (a, b, h0, h1) => [[a, h0], [b, h0], [b, h1], [a, h1]];
  if (faces.includes('f')) B.quad(bucket, P(s0, o1, y0), P(s1, o1, y0), P(s1, o1, y1), P(s0, o1, y1), uvs(s0, s1, y0, y1), opt);
  if (faces.includes('e')) {
    B.quad(bucket, P(s0, o0, y0), P(s0, o1, y0), P(s0, o1, y1), P(s0, o0, y1), uvs(o0, o1, y0, y1), opt);
    B.quad(bucket, P(s1, o1, y0), P(s1, o0, y0), P(s1, o0, y1), P(s1, o1, y1), uvs(o0, o1, y0, y1), opt);
  }
  if (faces.includes('t')) B.quad(bucket, P(s0, o1, y1), P(s1, o1, y1), P(s1, o0, y1), P(s0, o0, y1), uvs(s0, s1, o0, o1), opt);
  if (faces.includes('u')) B.quad(bucket, P(s0, o0, y0), P(s1, o0, y0), P(s1, o1, y0), P(s0, o1, y0), uvs(s0, s1, o0, o1), opt);
}
const sheet = (B, bucket, F, s0, s1, o, y0, y1, colour) => {
  const P = (s, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  B.quad(bucket, P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[s0, y0], [s1, y0], [s1, y1], [s0, y1]], colour ? { colour } : {});
};
// a window: its pane `o` before the wall, a thin dark frame round it
function windowOn(B, F, s0, s1, y0, y1, o = 0) {
  sheet(B, 'glass', F, s0, s1, o + 0.02, y0, y1);
  pbox(B, F, s0 - 0.06, s0, o, o + 0.07, y0, y1, C.frame, 'fe');
  pbox(B, F, s1, s1 + 0.06, o, o + 0.07, y0, y1, C.frame, 'fe');
  pbox(B, F, s0 - 0.06, s1 + 0.06, o, o + 0.07, y1, y1 + 0.06, C.frame, 'fu');
  pbox(B, F, s0 - 0.06, s1 + 0.06, o, o + 0.1, y0 - 0.05, y0, C.frame, 'ft');
}

// a narrow front: the larch bay (left or right by the house) with a window on each floor, the balcony of larch slats on
// the upper floor before it and a little past it, a window and a French window in the white part beside it
function front(B, F, k, H) {
  const { w, out } = S.bay, left = k % 2 === 0;
  const b0 = left ? 0.35 : F.len - 0.35 - w, b1 = b0 + w, bc = (b0 + b1) / 2;
  const y0 = H.floor - 0.15, y1 = H.top - 0.1;
  pbox(B, F, b0, b1, 0, out, y0, y1, null, 'fe', 'boards');
  pbox(B, F, b0 - 0.05, b1 + 0.05, 0, out + 0.05, y1, y1 + 0.12, C.edge, 'fetu');
  windowOn(B, F, bc - 0.9, bc + 0.9, H.floor + 0.05, H.floor + 2.3, out);
  windowOn(B, F, bc - 0.7, bc + 0.7, H.floor + S.storey + 0.05, H.floor + S.storey + 2.3, out);
  const w0 = left ? b1 + 0.6 : 0.6, w1 = left ? F.len - 0.6 : b0 - 0.6, wc = (w0 + w1) / 2;
  if (w1 - w0 < 1.2) return;
  windowOn(B, F, wc - 0.65, wc + 0.65, H.floor + 0.6, H.floor + 2.3);
  const yb = H.floor + S.storey;
  windowOn(B, F, wc - 0.5, wc + 0.5, yb + 0.05, yb + 2.3);
  // (the balcony: its slab, a parapet of larch slats with a rail over it, its posts at the ends)
  const s0 = left ? 0.25 : b0 - 1.0, s1 = left ? b1 + 1.0 : F.len - 0.25, D = out + S.balcony;
  pbox(B, F, s0, s1, 0, D, yb - 0.2, yb, C.slab, 'fetu');
  pbox(B, F, s0, s1, D - 0.06, D, yb, yb + 1.0, null, 'fe', 'boards');
  pbox(B, F, s0 - 0.02, s1 + 0.02, D - 0.08, D + 0.02, yb + 1.0, yb + 1.06, C.slat, 'fetu');
  for (const s of [s0 + 0.03, s1 - 0.03]) pbox(B, F, s - 0.03, s + 0.03, 0, D - 0.06, yb, yb + 1.0, C.slat, 'fe');
}

function buildHouse(B, h, k) {
  const H = heights(h, groundHeight), R = outwardRing(h.ring);
  for (const { F, front: isFront, shared } of walls(h)) {
    if (shared) continue;
    sheet(B, 'render', F, 0, F.len, 0, H.base, H.top);
    pbox(B, F, -0.02, F.len + 0.02, 0, 0.03, H.base, H.floor - 0.05, C.plinth, 'f');
    pbox(B, F, -0.15, F.len + 0.15, 0, 0.15, H.top, H.top + 0.3, C.edge, 'fetu');
    if (isFront) { front(B, F, k, H); continue; }
    // (the side walls: a window every 4 m on each floor)
    const n = Math.floor((F.len - 1) / 4);
    for (let i = 0; i < n; i++) {
      const s = (F.len - (n - 1) * 4) / 2 + i * 4;
      for (let st = 0; st < S.storeys; st++) windowOn(B, F, s - 0.55, s + 0.55, H.floor + st * S.storey + 0.9, H.floor + st * S.storey + 2.3);
    }
  }
  flatRoof(B, R, H.top + 0.3);
  // the solar panels: rows across the roof, clear of its edges
  const xs = h.ring.map((p) => p[0]), zs = h.ring.map((p) => p[1]);
  const x0 = Math.min(...xs) + 1.2, x1 = Math.max(...xs) - 1.2, y = H.top + 0.5;
  for (let z = Math.min(...zs) + 1.5; z + 1.1 < Math.max(...zs) - 1.5; z += 1.9) {
    if (![[x0, z], [x1, z], [x0, z + 1.1], [x1, z + 1.1]].every(([x, zz]) => pointInRing(h.ring, x, zz))) continue;
    B.quad('trim', [x0, y, z + 1.1], [x1, y, z + 1.1], [x1, y + 0.3, z], [x0, y + 0.3, z], undefined, { colour: C.panel });
  }
}

/** Builds the houses into `scene`: { group, colliders } (none: OpenStreetMap's footprints keep their walls for the player) */
export function buildSolariapark(scene) {
  const root = new THREE.Group();
  root.name = 'Solariapark';
  root.userData.terrain = 'absolute'; // its heights are the world's (main.js placeOnTerrain leaves it be)
  const B = new Builder({ name: 'Solariapark' }), M = materials();
  S.houses.forEach((h, k) => buildHouse(B, h, k));
  root.add(...B.meshes(M));
  scene.add(root);
  return { group: root, colliders: [] };
}
