import * as THREE from 'three/webgpu';
import { abs, attribute, float, fract, mix, smoothstep, uv, vec3 } from 'three/tsl';
import { addLevelArea, addStorey, groundHeight } from './terrain.js';
import { Builder, fade, nightGlow, worldNoise } from './building-kit.js';
import { snowyStreet } from './season.js';
import { QUALITY } from './quality.js';
import {
  COLUMNS, DECK_CUTS, LENGTHS, PAVED, PIECES, RAMP, ROAD_EDGE, SLAB, STAIRS, STOREY, WIDTH, YARD_EDGE, deckAt, deckPoint, floorAt, rampAt, rampPoint, rampRing
} from './pischa-deck-data.js';

// The Pischabahn's parking deck at Dörfji (js/pischa-deck-data.js: what is measured and what is laid out by rule): the
// concrete deck with its edge beam and railing, the storey under it with its floor, columns, light tubes and the walls
// towards the yard (which lies up to 1.8 m over that floor) and the road, the stairs in their notch and the ramp. One
// drives and walks on both levels: js/terrain.js addStorey gives the two heights and cuts the terrain out under the deck.
// The cars and the bays' lines are js/parking.js'. Four meshes.

const ground = (x, z) => groundHeight(x, z);
const floor = (x, z) => floorAt(x, z, ground);
const all = [...YARD_EDGE, ...ROAD_EDGE], xs = all.map((p) => p[0]), zs = all.map((p) => p[1]);
addStorey({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), deck: deckAt, floor, cuts: DECK_CUTS });
addLevelArea(rampRing().flat(), (x, z) => rampAt(x, z, ground));

const EDGE = 0.22, RAIL = 1.1; // m over the deck: the edge beam's top, the railing's
const BEAM = [0.4, 0.385, 0.35], WALL = [0.36, 0.35, 0.325], SHADE = [0.3, 0.295, 0.28], STEEL = [0.3, 0.32, 0.33], STEP = [0.44, 0.43, 0.4];

function materials() {
  const M = {};
  const deck = new THREE.MeshStandardNodeMaterial({ roughness: 0.93, metalness: 0 });
  const conc = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  const base = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
  const tube = new THREE.MeshStandardNodeMaterial({ roughness: 0.5, metalness: 0 });
  tube.colorNode = vec3(0.8, 0.8, 0.76);
  tube.emissiveNode = vec3(1, 0.93, 0.8).mul(nightGlow().mul(1.6).add(0.55));
  if (QUALITY.simpleMaterials) {
    deck.colorNode = vec3(0.31, 0.3, 0.26);
    base.colorNode = vec3(0.2, 0.2, 0.195);
  } else {
    // pale concrete as on the aerial photo, a shade of its own per field between the joints, stained in broad patches
    const near = fade(40, 160), joint = smoothstep(0.03, 0.012, abs(fract(uv().x.div(7.5)).sub(0.5)).mul(7.5));
    const stains = worldNoise(0.13).mul(0.6).add(worldNoise(0.9).mul(0.4));
    deck.colorNode = mix(vec3(0.25, 0.24, 0.21), vec3(0.36, 0.345, 0.3), stains).mul(float(1).sub(joint.mul(near).mul(0.35)));
    base.colorNode = mix(vec3(0.15, 0.15, 0.148), vec3(0.25, 0.248, 0.24), worldNoise(0.35).mul(0.5).add(worldNoise(1.9).mul(0.5)));
    // (the forms' boards on walls and beams, water marks)
    const boards = smoothstep(0.02, 0.008, abs(fract(uv().y.div(0.5)).sub(0.5)).mul(0.5)).mul(fade(15, 50)).mul(0.18);
    conc.colorNode = attribute('color', 'vec3').mul(mix(float(0.8), float(1.12), worldNoise(0.6))).mul(float(1).sub(boards));
  }
  M.deck = snowyStreet(deck, { cover: 0.85 });
  M.conc = conc; M.floor = base; M.tube = tube;
  return M;
}

/** A thin box between two points of the plan, `w` wide, from its foot to its top at either end: a beam, a wall, a rail */
function bar(B, bucket, a, b, w, [ya0, ya1], [yb0, yb1], colour) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, nx = (dz / L) * w / 2, nz = (-dx / L) * w / 2, o = { colour };
  const p = (q, side, y) => [q[0] + nx * side, y, q[1] + nz * side];
  const uvs = (l, h) => [[0, 0], [l, 0], [l, h], [0, h]], h = ya1 - ya0;
  B.quad(bucket, p(b, 1, yb0), p(a, 1, ya0), p(a, 1, ya1), p(b, 1, yb1), uvs(L, h), o);
  B.quad(bucket, p(a, -1, ya0), p(b, -1, yb0), p(b, -1, yb1), p(a, -1, ya1), uvs(L, h), o);
  B.quad(bucket, p(a, 1, ya1), p(a, -1, ya1), p(b, -1, yb1), p(b, 1, yb1), uvs(w, 0.2), o);
  B.quad(bucket, p(b, 1, yb0), p(b, -1, yb0), p(a, -1, ya0), p(a, 1, ya0), uvs(w, 0.2), o);
  B.quad(bucket, p(a, 1, ya0), p(a, -1, ya0), p(a, -1, ya1), p(a, 1, ya1), uvs(w, h), o);
  B.quad(bucket, p(b, -1, yb0), p(b, 1, yb0), p(b, 1, yb1), p(b, -1, yb1), uvs(w, h), o);
}
/** The collider of such a wall, solid from y0 to y1 */
function solid(a, b, w, y0, y1) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), cs = (b[0] - a[0]) / L, sn = -(b[1] - a[1]) / L, hx = L / 2, hz = w / 2;
  const cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}

/**
 * Builds the deck into `scene`. Returns { group, colliders } at world heights.
 */
export function buildPischaDeck(scene) {
  const root = new THREE.Group();
  root.name = 'Pischa parking deck';
  root.userData.terrain = 'absolute'; // (main.js placeOnTerrain leaves it be)
  const B = new Builder({ name: 'Pischa deck' }), colliders = [];
  // the deck's height without the notch: by the edges, a hair inside them
  const at = (i, m, s) => deckPoint(i, m / LENGTHS[i], s);
  const top = (i, m, s) => {
    const t = m / LENGTHS[i], y = (E) => E[i][2] + (E[i + 1][2] - E[i][2]) * t;
    return y(YARD_EDGE) + (y(ROAD_EDGE) - y(YARD_EDGE)) * s;
  };
  let along = 0;
  // --- The deck and the floor, in strips
  const strip = (i, m0, m1, s0, s1) => {
    const P = (m, s, lift) => { const [x, z] = at(i, m, s); return [x, top(i, m, s) + lift, z]; };
    const U = [[along + m0, s0 * WIDTH], [along + m0, s1 * WIDTH], [along + m1, s1 * WIDTH], [along + m1, s0 * WIDTH]];
    B.quad('deck', P(m0, s0, PAVED), P(m0, s1, PAVED), P(m1, s1, PAVED), P(m1, s0, PAVED), U);
    B.quad('conc', P(m0, s1, -SLAB), P(m0, s0, -SLAB), P(m1, s0, -SLAB), P(m1, s1, -SLAB), U, { colour: SHADE });
  };
  const paving = (i, m0, m1, s0, s1) => {
    const P = (m, s) => { const [x, z] = at(i, m, s), [ix, iz] = at(i, Math.max(0.02, Math.min(LENGTHS[i] - 0.02, m)), Math.max(0.002, Math.min(0.998, s))); return [x, floor(ix, iz) + PAVED, z]; };
    B.quad('floor', P(m0, s0), P(m0, s1), P(m1, s1), P(m1, s0));
  };
  const notch = STAIRS.depth / WIDTH;
  for (let i = 0; i < PIECES; i++) {
    const L = LENGTHS[i];
    if (i) strip(i, 0, L, 0, 1);
    else {
      strip(0, 0, STAIRS.from, 0, 1); strip(0, STAIRS.from, STAIRS.to, notch, 1); strip(0, STAIRS.to, L, 0, 1);
    }
    // (the floor bends down or up to the ground at the ends: strips of a metre and a half, three across)
    const n = Math.ceil(L / 1.5);
    for (let k = 0; k < n; k++) for (const [s0, s1] of [[0, notch], [notch, 0.6], [0.6, 1]]) {
      const m0 = (L * k) / n, m1 = (L * (k + 1)) / n;
      if (i === 0 && !s0 && m1 > STAIRS.foot) { if (m0 < STAIRS.foot) paving(0, m0, STAIRS.foot, s0, s1); if (m1 > STAIRS.to) paving(0, Math.max(m0, STAIRS.to), m1, s0, s1); continue; }
      paving(i, m0, m1, s0, s1);
    }
    along += L;
  }

  // --- The edges: beam and railing on the deck, the walls of the storey below
  const railing = (a, b, ya, yb) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 2));
    const Q = (k) => { const f = k / n; return [[a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], ya + (yb - ya) * f]; };
    for (let k = 0; k <= n; k++) { const [p, y] = Q(k); bar(B, 'conc', [p[0] - 0.03, p[1]], [p[0] + 0.03, p[1]], 0.06, [y, y + RAIL], [y, y + RAIL], STEEL); }
    for (const h of [0.55, RAIL - 0.05]) bar(B, 'conc', a, b, 0.05, [ya + h, ya + h + 0.06], [yb + h, yb + h + 0.06], STEEL);
  };
  const edge = (i, m0, m1, s, beam = true) => {
    const a = at(i, m0, s), b = at(i, m1, s), ya = top(i, m0, s), yb = top(i, m1, s);
    bar(B, 'conc', a, b, 0.3, [ya - SLAB - 0.12, ya + (beam ? EDGE : 0)], [yb - SLAB - 0.12, yb + (beam ? EDGE : 0)], BEAM);
    if (!beam) return;
    railing(a, b, ya, yb);
    colliders.push(solid(a, b, 0.3, Math.min(ya, yb) - SLAB - 0.1, Math.max(ya, yb) + RAIL));
  };
  const IN = 0.15 / WIDTH, pieces = (from, to, step) => { const n = Math.max(1, Math.round((to - from) / step)); return Array.from({ length: n }, (_, k) => [from + ((to - from) * k) / n, from + ((to - from) * (k + 1)) / n]); };
  for (let i = 0; i < PIECES; i++) {
    const L = LENGTHS[i];
    for (const [m0, m1] of pieces(0, L, 6)) edge(i, m0, m1, 1 - IN);
    const runs = i ? [[0, L]] : [[0, RAMP.from], [RAMP.to, L]];
    for (const [from, to] of runs) for (const [m0, m1] of pieces(from, to, 6)) edge(i, m0, m1, IN);
    if (!i) edge(0, RAMP.from, RAMP.to, IN, false);
    // the storey's walls: on the road's side a parapet on its foot in the bank, on the yard's as high as the yard lies
    for (const [s, out] of [[IN, -1], [1 - IN, 1]]) for (const [m0, m1] of pieces(0, L, 3)) {
      const a = at(i, m0, s), b = at(i, m1, s), ends = [m0, m1].map((m) => {
        const [x, z] = at(i, m, s + (out * 0.7) / WIDTH), [fx, fz] = at(i, Math.max(0.05, Math.min(L - 0.05, m)), s < 0.5 ? 0.3 : 0.7), g = ground(x, z), f = floor(fx, fz), ceiling = top(i, m, s) - SLAB;
        const by = !i && s < 0.5 && m1 > STAIRS.from && m0 < STAIRS.to; // (beside the stairs up to the deck)
        return [Math.min(g, f) - 1.6, by ? ceiling : Math.min(ceiling, Math.max(f + 0.95, g + 0.3))];
      });
      bar(B, 'conc', a, b, 0.3, ends[0], ends[1], WALL);
      colliders.push(solid(a, b, 0.3, Math.min(ends[0][0], ends[1][0]), Math.max(ends[0][1], ends[1][1])));
    }
  }
  // the two open ends: beam and railing over the entrance, a sill under the floor's edge
  for (const [i, m, inward] of [[0, 0.15, 0.6], [2, LENGTHS[2] - 0.15, -0.6]]) {
    for (let k = 0; k < 3; k++) {
      const s0 = k / 3, s1 = (k + 1) / 3, a = at(i, m, s0), b = at(i, m, s1), ya = top(i, m, s0), yb = top(i, m, s1);
      bar(B, 'conc', a, b, 0.3, [ya - SLAB - 0.12, ya + EDGE], [yb - SLAB - 0.12, yb + EDGE], BEAM);
      railing(a, b, ya, yb);
      colliders.push(solid(a, b, 0.3, Math.min(ya, yb) - SLAB, Math.max(ya, yb) + RAIL));
      const fa = floor(...at(i, m + inward, Math.max(0.01, s0))), fb = floor(...at(i, m + inward, Math.min(0.99, s1)));
      bar(B, 'conc', a, b, 0.3, [fa - 1.5, fa + PAVED - 0.02], [fb - 1.5, fb + PAVED - 0.02], WALL);
    }
  }

  // --- The columns, the beams over them and the light tubes over the aisle
  for (const [x, z, i, m] of COLUMNS) {
    const s = (deckPoint(i, m / LENGTHS[i], 0)[0] - x) ** 2 + (deckPoint(i, m / LENGTHS[i], 0)[1] - z) ** 2 < 4 ? 0 : 1;
    const c = [x, z], f = floor(x, z), y = top(i, m, s) - SLAB, [wx, wz] = [at(i, m + 0.17, s), at(i, m - 0.17, s)], d = [(wx[0] - wz[0]) / 2, (wx[1] - wz[1]) / 2];
    bar(B, 'conc', [c[0] - d[0], c[1] - d[1]], [c[0] + d[0], c[1] + d[1]], 0.4, [f - 0.3, y], [f - 0.3, y], BEAM);
    colliders.push(solid([c[0] - d[0], c[1] - d[1]], [c[0] + d[0], c[1] + d[1]], 0.4, f - 0.3, y));
    if (!s) continue;
    // (a beam across from column to column under the slab)
    const from = !i && m > STAIRS.from - 0.6 && m < STAIRS.to + 0.3 ? notch : 0.02;
    bar(B, 'conc', at(i, m, from), at(i, m, 0.98), 0.35, [top(i, m, from) - SLAB - 0.28, top(i, m, from) - SLAB + 0.02], [top(i, m, 0.98) - SLAB - 0.28, top(i, m, 0.98) - SLAB + 0.02], SHADE);
    if (m + 3.75 < LENGTHS[i]) {
      const lm = m + 3.75, y0 = top(i, lm, 0.5) - SLAB;
      bar(B, 'tube', at(i, lm - 0.7, 0.5), at(i, lm + 0.7, 0.5), 0.12, [y0 - 0.14, y0 - 0.05], [y0 - 0.14, y0 - 0.05], null);
    }
  }
  // the slab itself, for the camera and whatever is too high for the storey (its underside, in fields that keep under the deck)
  for (let i = 0; i < PIECES; i++) for (const [m0, m1] of pieces(0, LENGTHS[i], 4)) for (const [s0, s1] of [[notch, 0.6], [0.6, 1], [0, notch]]) {
    if (!i && !s0 && m1 > STAIRS.from && m0 < STAIRS.to) continue;
    const low = Math.min(top(i, m0, s0), top(i, m1, s0), top(i, m0, s1), top(i, m1, s1)), mid = (s0 + s1) / 2;
    colliders.push(solid(at(i, m0, mid), at(i, m1, mid), (s1 - s0) * WIDTH, low - SLAB, low - 0.06));
  }

  // --- The stairs: the steps between the yard's wall and their own cheek, the notch's edge with its railing
  {
    const n = Math.ceil((STAIRS.to - STAIRS.foot) / 0.31);
    for (let k = 0; k < n; k++) {
      const m0 = STAIRS.foot + k * 0.31, m1 = Math.min(STAIRS.to, m0 + 0.31), y = floor(...at(0, (m0 + m1) / 2, notch / 2)) + 0.05, y0 = floor(...at(0, STAIRS.foot - 0.2, notch / 2)) - 0.3;
      bar(B, 'conc', at(0, m0, notch / 2), at(0, m1, notch / 2), STAIRS.depth - 0.1, [y0, y], [y0, y], STEP);
    }
    for (const [a, b] of [[[STAIRS.from, notch], [(STAIRS.from + STAIRS.to) / 2, notch]], [[(STAIRS.from + STAIRS.to) / 2, notch], [STAIRS.to, notch]], [[STAIRS.from, 0.01], [STAIRS.from, notch]]]) {
      const p = at(0, ...a), q = at(0, ...b), yp = top(0, ...a), yq = top(0, ...b);
      bar(B, 'conc', p, q, 0.2, [yp - SLAB, yp + EDGE], [yq - SLAB, yq + EDGE], BEAM);
      railing(p, q, yp, yq);
      colliders.push(solid(p, q, 0.2, Math.min(yp, yq) - SLAB, Math.max(yp, yq) + RAIL));
    }
    // (the cheek under the flight's open side)
    const c0 = at(0, STAIRS.foot, notch), c1 = at(0, STAIRS.to, notch), f = floor(...at(0, STAIRS.foot - 0.2, notch / 2));
    colliders.push(solid(at(0, STAIRS.foot + 1.5, notch), c1, 0.2, f - 0.2, f + STOREY));
    bar(B, 'conc', c0, c1, 0.12, [f - 0.3, f + 0.25], [f - 0.3, f + STOREY - SLAB], WALL);
  }

  // --- The ramp from the yard
  {
    const y = (m, out) => { const [x, z] = rampPoint(m, out); return rampAt(x, z, ground); }, P = (m, out) => { const [x, z] = rampPoint(m, out); return [x, y(m, out) + PAVED, z]; };
    const [m0, m1, o1] = [RAMP.from, RAMP.to, RAMP.out];
    B.quad('deck', P(m0, o1), P(m0, -0.3), P(m1, -0.3), P(m1, o1), [[0, 0], [o1, 0], [o1, 3], [0, 3]]);
    for (const m of [m0, m1]) {
      const a = rampPoint(m, 0.1), b = rampPoint(m, o1 - 0.8), ya = y(m, 0), yb = y(m, o1 - 0.8);
      bar(B, 'conc', a, b, 0.25, [ya - 3, ya + EDGE], [Math.min(yb, ground(...b)) - 0.8, yb + EDGE], BEAM);
      railing(a, b, ya, yb);
      colliders.push(solid(a, b, 0.25, Math.min(ya, yb) - 2, Math.max(ya, yb) + 0.7));
    }
  }

  root.add(...B.meshes(materials()));
  for (const mesh of root.children) if (mesh.name.endsWith('tube')) mesh.castShadow = false;
  scene.add(root);
  return { group: root, colliders };
}
