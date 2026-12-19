import * as THREE from 'three/webgpu';
import { float, mix, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { NEWER_THAN_SWISSBUILDINGS } from './buildings.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, flatRoof, worldNoise } from './building-kit.js';
import { SUNNABELLE, VIEWS, inLoggia, onWall, outwardRing, pointInRing, top, walls, windows } from './sunnabelle-data.js';

export { SUNNABELLE, VIEWS };

// The house of flats Sunnabelle at Gadaweg 8, new in 2026, after the user's photograph (js/sunnabelle-data.js):
// swisstopo does not have it yet and js/buildings.js drew it from its OpenStreetMap footprint as a plain box (it keeps
// its walls for the player). White render, room-high glazing in grey surrounds with grey parapet panels in every bay, a grey band at each
// floor, a grey cornice, loggias at its two east corners, solar panels on the roof. Four meshes: the render, the roof,
// the trim (vertex colours) and the glass.

NEWER_THAN_SWISSBUILDINGS.delete(SUNNABELLE.osm);

const D = SUNNABELLE;
const RENDER = [0.66, 0.66, 0.64];
const C = {
  band: [0.2, 0.205, 0.21], cornice: [0.22, 0.225, 0.23], frame: [0.12, 0.125, 0.13], panel: [0.2, 0.205, 0.21],
  recess: [0.16, 0.165, 0.17], solar: [0.03, 0.04, 0.07], solarFrame: [0.4, 0.4, 0.42], plinth: [0.3, 0.3, 0.29]
};
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.22, 0.22, 0.21], 0.9);
  M.trim = SIMPLE_SKINS.plain([1, 1, 1], 0.75, 0.05, { vertexColors: true });
  M.glass = SIMPLE_SKINS.glow([0.045, 0.05, 0.055], 0.08, 0.4, [1.0, 0.82, 0.58], 0.3);
  if (QUALITY.simpleMaterials) { M.render = SIMPLE_SKINS.plain(RENDER, 0.9); return M; }
  M.render = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
  M.render.colorNode = vec3(...RENDER).mul(mix(float(0.96), float(1.03), worldNoise(0.5)));
  return M;
}

/** A box in a wall's frame with only the faces that are seen: f front, e ends, t top, u underside */
function pbox(B, F, s0, s1, o0, o1, y0, y1, colour, faces = 'fetu') {
  const P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; }, opt = { colour };
  if (faces.includes('f')) B.quad('trim', P(s0, o1, y0), P(s1, o1, y0), P(s1, o1, y1), P(s0, o1, y1), undefined, opt);
  if (faces.includes('e')) {
    B.quad('trim', P(s0, o0, y0), P(s0, o1, y0), P(s0, o1, y1), P(s0, o0, y1), undefined, opt);
    B.quad('trim', P(s1, o1, y0), P(s1, o0, y0), P(s1, o0, y1), P(s1, o1, y1), undefined, opt);
  }
  if (faces.includes('t')) B.quad('trim', P(s0, o1, y1), P(s1, o1, y1), P(s1, o0, y1), P(s0, o0, y1), undefined, opt);
  if (faces.includes('u')) B.quad('trim', P(s0, o0, y0), P(s1, o0, y0), P(s1, o1, y0), P(s0, o1, y0), undefined, opt);
}
const sheet = (B, bucket, F, s0, s1, o, y0, y1, colour) => {
  const P = (s, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  B.quad(bucket, P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[s0, y0], [s1, y0], [s1, y1], [s0, y1]], colour ? { colour } : {});
};

function buildWalls(B) {
  const roofY = top + D.parapet;
  for (const F of walls()) {
    sheet(B, 'render', F, 0, F.len, 0, D.base, roofY);
    // the plinth, the bands at the floors, the cornice
    pbox(B, F, -0.02, F.len + 0.02, 0, 0.03, D.base, D.floor + 0.3, C.plinth, 'ft');
    for (let k = 1; k < D.storeys; k++) pbox(B, F, -0.08, F.len + 0.08, 0, 0.1, D.floor + k * D.storey - 0.25, D.floor + k * D.storey + 0.2, C.band, 'fetu');
    pbox(B, F, -0.9, F.len + 0.9, 0, 0.9, roofY - 0.15, roofY + 0.45, C.cornice, 'fetu');
    // the loggias at the east corners: dark recesses with grey glass railings, storey by storey
    for (const [a, b] of [[0, D.loggia.reach], [F.len - D.loggia.reach, F.len]]) {
      if (a < 0 || !inLoggia(F, a, b)) continue;
      for (let k = 0; k < D.storeys; k++) {
        const y = D.floor + k * D.storey;
        sheet(B, 'trim', F, a + 0.05, b - 0.05, 0.02, y + 0.2, y + D.storey - 0.15, C.recess);
        sheet(B, 'glass', F, a + 0.4, b - 0.4, 0.03, y + 0.5, y + 2.5);
        pbox(B, F, a + 0.05, b - 0.05, 0.03, 0.08, y + 0.2, y + 1.15, C.panel, 'fetu');
      }
    }
  }
}

// a window axis: room-high glazing in a grey surround, a thin dark frame and mullion, a grey parapet panel over its lower
// metre (but on the ground floor)
function windowAt(B, W) {
  const { F, s, w } = W, y = D.floor + W.storey * D.storey, s0 = s - w / 2, s1 = s + w / 2;
  if (y + 0.3 < groundHeight(...onWall(F, s, 0.8)) + 0.2) return;
  const y0 = y + 0.2, y1 = y + D.storey - 0.3;
  sheet(B, 'trim', F, s0 - 0.12, s1 + 0.12, 0.015, y0 - 0.05, y1 + 0.1, C.panel);
  sheet(B, 'glass', F, s0, s1, 0.03, y0, y1);
  pbox(B, F, s0 - 0.05, s0, 0.02, 0.08, y0, y1, C.frame, 'fe');
  pbox(B, F, s1, s1 + 0.05, 0.02, 0.08, y0, y1, C.frame, 'fe');
  pbox(B, F, s0 - 0.05, s1 + 0.05, 0.02, 0.08, y1, y1 + 0.05, C.frame, 'fu');
  pbox(B, F, s - 0.03, s + 0.03, 0.02, 0.07, y0, y1, C.frame, 'f');
  if (W.storey > 0) pbox(B, F, s0 - 0.02, s1 + 0.02, 0.07, 0.12, y0, y0 + 1.0, C.panel, 'fetu');
}

// the solar panels: rows of dark panels tilted to the south over the roof, clear of its edges
function solar(B) {
  const S = D.solar, R = D.ring, y = top + D.parapet + 0.1;
  const xs = R.map((p) => p[0]), zs = R.map((p) => p[1]);
  const t = (S.tilt * Math.PI) / 180, rise = Math.sin(t) * S.depth, run = Math.cos(t) * S.depth;
  for (let z = Math.min(...zs) + S.inset; z + run < Math.max(...zs) - S.inset; z += S.row) {
    let x0 = null;
    const flush = (x1) => {
      if (x0 === null || x1 - x0 < 2) { x0 = null; return; }
      // (low edge to the south: bigger z)
      const a = [x0, y + 0.3, z + run], b = [x1, y + 0.3, z + run], c = [x1, y + 0.3 + rise, z], d = [x0, y + 0.3 + rise, z];
      B.quad('trim', a, b, c, d, undefined, { colour: C.solar });
      B.quad('trim', [x1, y, z + run], [x0, y, z + run], [x0, y + 0.3, z + run], [x1, y + 0.3, z + run], undefined, { colour: C.solarFrame });
      x0 = null;
    };
    for (let x = Math.min(...xs) + S.inset; x <= Math.max(...xs) - S.inset; x += 0.5) {
      const inside = [[0, 0], [0, run], [S.inset, 0], [-S.inset, 0], [0, -S.inset + 0.5], [0, run + S.inset - 0.5]].every(([dx, dz]) => pointInRing(R, x + dx, z + dz));
      if (inside && x0 === null) x0 = x;
      if (!inside && x0 !== null) flush(x - 0.5);
    }
    flush(Math.max(...xs) - S.inset);
  }
}

/** Builds the house into `scene`: { group, colliders } (none: OpenStreetMap's footprint keeps its walls for the player) */
export function buildSunnabelle(scene) {
  const root = new THREE.Group();
  root.name = 'Sunnabelle';
  root.userData.terrain = 'absolute'; // its heights are the world's (main.js placeOnTerrain leaves it be)
  const B = new Builder({ name: 'Sunnabelle' }), M = materials();
  buildWalls(B);
  for (const W of windows()) windowAt(B, W);
  flatRoof(B, outwardRing(D.ring), top + D.parapet - 0.05);
  solar(B);
  root.add(...B.meshes(M));
  scene.add(root);
  return { group: root, colliders: [] };
}
