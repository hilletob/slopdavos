import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { QUALITY } from './quality.js';
import { Builder, flatRoof, roomGlass, roomUV } from './building-kit.js';
import { BERUFSFACHSCHULE as S, feetOf, onWall, outline, outwardRing, pointInRing, wallFrame } from './berufsfachschule-data.js';

export { S as BERUFSFACHSCHULE };

// The Berufsfachschule Davos (js/berufsfachschule-data.js), a school of concrete, dark green glass and dark timber boards
// between the Bahnhofstrasse and the Hotel Grischa: every bay of a glazed wall a field of glass over boards between two
// piers, storey by storey down to the ground before it; the stone slabs and the folded tower on the street. Three meshes:
// the walls (vertex colours), the glass, the roofs.

excludeBuildings(S.exclude);
SURVEYED_FOOTPRINTS.set(S.osm, [outline]);

const C = {
  concrete: [0.36, 0.35, 0.325], pier: [0.45, 0.44, 0.41], slab: [0.34, 0.345, 0.34], joint: [0.17, 0.17, 0.17], boards: [0.07, 0.035, 0.025],
  frame: [0.05, 0.075, 0.06], edge: [0.4, 0.4, 0.39], fold: [0.3, 0.295, 0.275], deep: [0.12, 0.12, 0.115]
};

const at = (F, s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
function flat(B, F, s0, s1, o, y0, y1, colour) { if (s1 - s0 > 0.01 && y1 - y0 > 0.01) B.quad('trim', at(F, s0, o, y0), at(F, s1, o, y0), at(F, s1, o, y1), at(F, s0, o, y1), undefined, { colour }); }

/** Another volume's roof over the wall's stretch at (x, z), just outside it: the wall is hidden below it */
function hiddenTo(part, x, z) {
  let y = -Infinity;
  for (const p of S.parts) if (p !== part && pointInRing(p.ring, x, z)) y = Math.max(y, p.top);
  return y;
}

// A stretch of a glazed wall: piers from the ground to the roof, between them glass over boards on every storey that
// clears the ground (or the lower roof) before it
function glazed(B, part, F, from, to) {
  const n = Math.max(1, Math.round((to - from - S.pier) / S.bay)), w = (to - from - S.pier) / n;
  for (let k = 0; k <= n; k++) {
    const s = from + k * w, [x, z] = onWall(F, s + S.pier / 2, 0.5), foot = Math.max(groundHeight(x, z) - 0.6, hiddenTo(part, x, z) - 0.1);
    if (foot < part.top - 0.5) B.box('trim', F, s, s + S.pier, 0, S.out, foot, part.top - 0.02, C.pier);
  }
  for (let k = 0; k < n; k++) {
    const s0 = from + k * w + S.pier, s1 = from + (k + 1) * w, clear = Math.max(...[s0, s1].map((s) => { const [x, z] = onWall(F, s, 0.6); return Math.max(groundHeight(x, z), hiddenTo(part, x, z)); }));
    for (const y of feetOf(part)) {
      if (y + S.field[0] < clear + 0.15) continue;
      flat(B, F, s0, s1, 0.05, Math.max(y + 0.12, clear + 0.02), y + S.field[0], C.boards);
      flat(B, F, s0, s1, 0.045, y + S.field[0], y + S.field[1], C.frame);
      const m = (s0 + s1) / 2, g0 = y + S.field[0] + 0.08, g1 = y + S.field[1] - 0.08;
      for (const [a, b] of [[s0 + 0.07, m - 0.04], [m + 0.04, s1 - 0.07]]) B.quad('glass', at(F, a, 0.06, g0), at(F, b, 0.06, g0), at(F, b, 0.06, g1), at(F, a, 0.06, g1), roomUV(...at(F, m, 0, g0)));
    }
  }
}

// The closed wall of stone slabs: one plane and its joints
function slabs(B, F, from, to, foot, top) {
  const [w, h] = S.street.slab;
  flat(B, F, from, to, 0.12, foot, top, C.slab);
  B.box('trim', F, to, to + 0.02, 0, 0.12, foot, top, C.slab);
  for (let s = from + w; s < to - 0.2; s += w) flat(B, F, s - 0.012, s + 0.012, 0.126, foot, top, C.joint);
  for (let y = top - h; y > foot; y -= h) flat(B, F, from, to, 0.126, y - 0.012, y + 0.012, C.joint);
}

// The folded tower: upright concrete folds before the wall, higher towards the south, their feet drawn in to the wall
function tower(B, F, T) {
  const w = (T.to - T.from) / T.folds;
  for (let k = 0; k < T.folds; k++) {
    const s0 = T.from + k * w, s1 = s0 + w * 0.62, y1 = T.head[1] + ((T.head[0] - T.head[1]) * (k + 1)) / T.folds, y0 = y1 - 0.35, f = T.foot, o = T.out;
    const [x, z] = onWall(F, s0, 0.5), g = groundHeight(x, z) - 0.4;
    const side = (s, flip) => {
      const p = [at(F, s, 0, f - 1.6), at(F, s, 0.35, f - 1.6), at(F, s, o, f), at(F, s, o, y0), at(F, s, 0, y1)];
      if (flip) p.reverse();
      for (let i = 1; i < 4; i++) B.tri('trim', p[0], p[i], p[i + 1], undefined, { colour: C.concrete });
    };
    side(s1, false); side(s0, true);
    flat(B, F, s0, s1, o, f, y0, C.pier);
    B.quad('trim', at(F, s0, 0.35, f - 1.6), at(F, s1, 0.35, f - 1.6), at(F, s1, o, f), at(F, s0, o, f), undefined, { colour: C.fold });
    B.quad('trim', at(F, s0, o, y0), at(F, s1, o, y0), at(F, s1, 0, y1), at(F, s0, 0, y1), undefined, { colour: C.edge });
    // (the slot between two folds: dark, a hand behind their edges)
    if (k < T.folds - 1) flat(B, F, s1, s0 + w, o * 0.55, f - 0.6, y0 - 0.4, C.deep);
    B.box('trim', F, s0, s1, 0, 0.35, g, f - 1.55, C.fold);
  }
  B.box('trim', F, T.from, T.to, -0.9, 0, S.parts[0].top - 0.1, T.head[1] + 0.4, C.concrete);
}

export function buildBerufsfachschule(scene) {
  const root = new THREE.Group();
  root.name = 'Berufsfachschule';
  root.userData.terrain = 'absolute';
  const B = new Builder({ name: 'Berufsfachschule' }), St = S.street;
  const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.05;
  for (const p of S.parts) {
    const ring = outwardRing(p.ring);
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
      if (F.len < 0.05) return;
      const [mx, mz] = onWall(F, F.len / 2, 0.3), hid = hiddenTo(p, mx, mz);
      if (hid >= p.top) return; // (inside a higher volume)
      flat(B, F, 0, F.len, 0, Math.max(p.from ?? S.base, hid - 0.2), p.top, C.concrete);
      B.box('trim', F, -0.1, F.len + 0.1, -0.25, 0.32, p.top - 0.22, p.top + 0.1, C.edge);
      if (p.plain) return;
      if (near(a, St.a) && near(b, St.b)) {
        slabs(B, F, ...St.slabs, groundHeight(...onWall(F, 4, 0.5)) - 0.8, p.top - 0.22);
        tower(B, F, St.tower);
        glazed(B, p, F, St.tower.to + 0.3, F.len);
      } else if (F.len > 3) glazed(B, p, F, 0, F.len);
    });
    flatRoof(B, ring, p.top - 0.02);
  }
  const M = {
    roof: SIMPLE_SKINS.snowRoof([0.3, 0.3, 0.29], 0.95),
    trim: SIMPLE_SKINS.plain([1, 1, 1], 0.88, 0, { vertexColors: true }),
    glass: !QUALITY.simpleMaterials ? roomGlass([0.018, 0.062, 0.05], { share: 0.2, late: 0.04, roughness: 0.14 }) : SIMPLE_SKINS.glow([0.018, 0.062, 0.05], 0.14, 0.5, [1.0, 0.85, 0.6], 0.22)
  };
  root.add(...B.meshes(M));
  scene.add(root);
  return { group: root, colliders: [] };
}
