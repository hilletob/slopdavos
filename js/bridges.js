import * as THREE from 'three/webgpu';
import { float, fract, hash, mix, mx_noise_float, positionWorld, smoothstep, step, uv, vec3, vec4 } from 'three/tsl';
import { snowyStreet } from './season.js';
import { QUALITY } from './quality.js';

// js/bridges.js
// How the bridges of the map are built (js/city-grid.js lays them, js/terrain.js has their decks). OpenStreetMap has each
// one's course, width and often its surface, seldom its make, so they are built by kind:
//  - 'timber': the footpaths' and tracks' (and the two streets with a wooden deck, the Skistrasse and the Hofstrasse):
//    planks across, beams under them, posts with a handrail and a middle rail;
//  - 'slab': the streets', and the paved footpaths': a concrete slab with a kerb beam along each edge; in the villages a steel
//    railing of upright bars on it, on the roads outside a guard rail with a hand rail over it;
//  - 'girder': the RhB's: a steel deck on two plate girders, a hand rail each side; 'arches' where it crosses high above
//    a gorge: masonry piers and arches.
// Each stands on an abutment at either end. Heights are the deck's (0) and metres up.

/** The ways whose surface OpenStreetMap gives as wood, though they are streets */
const WOODEN = new Set(['w75116420', 'w98778133']);
/** The cantonal roads: a guard rail */
const CANTONAL = /^(primary|secondary|tertiary)$/;
const LIGHT = /^(path|track|footway|cycleway|steps|pedestrian)$/;
/** How bridge way `road` is built, `length` m long: { type, slab (how thick, m), rail: 'timber' | 'bars' | 'guard' | null } */
export function bridgeLook(road, length = 10, clearance = 2) {
  const paved = /^p/.test(road.sf || '');
  // (a ramp between walls: masonry down to the ground, tools/ways-under-bridges.mjs)
  if (road.solid) return { type: 'slab', slab: 0.3, rail: 'bars' };
  if (WOODEN.has(road.id)) return { type: 'timber', slab: 0.55, rail: 'timber', heavy: true };
  if (LIGHT.test(road.kind) && !paved) {
    // (a couple of planks over a brook in the mountains has no railing)
    const bare = road.kind === 'path' && length < 7 && clearance < 1.4;
    return { type: 'timber', slab: road.kind === 'track' ? 0.5 : 0.36, rail: bare ? null : 'timber', heavy: road.kind === 'track' };
  }
  if (LIGHT.test(road.kind)) return { type: 'slab', slab: length > 14 ? 0.5 : 0.34, rail: 'bars' };
  return { type: 'slab', slab: length > 25 ? 1.15 : length > 12 ? 0.85 : 0.6, rail: CANTONAL.test(road.kind) ? 'guard' : 'bars' };
}
/** How a railway's bridge is built: `height` m at most over the ground */
export const railBridgeLook = (length, height) => (height > 12 && length > 30 ? 'arches' : 'girder');

let mats = null;
/** { timber, steel, bars, stone }: laid with uv in metres (along, across or up) */
export function bridgeMaterials() {
  if (mats) return mats;
  const timber = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 }), steel = new THREE.MeshStandardNodeMaterial({ roughness: 0.5, metalness: 0.45, color: 0x7f878a });
  const bars = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0.4, side: THREE.DoubleSide }), stone = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
  const along = uv().x, board = along.div(0.19), id = hash(board.floor().add(positionWorld.x.div(40).floor().mul(17)));
  timber.colorNode = QUALITY.simpleMaterials ? vec3(0.2, 0.145, 0.095)
    : mix(vec3(0.155, 0.11, 0.072), vec3(0.27, 0.215, 0.155), id.mul(0.7).add(mx_noise_float(positionWorld.mul(2.2)).mul(0.25).add(0.12))).mul(float(1).sub(smoothstep(0.88, 0.97, fract(board)).mul(0.6)));
  // (upright bars every 12 cm in a panel: drawn, not built)
  bars.colorNode = vec4(vec3(0.21, 0.235, 0.235), step(fract(along.div(0.12)), 0.2));
  bars.alphaTest = 0.5;
  const row = uv().y.div(0.42), at = along.div(0.8).add(hash(row.floor()).mul(0.9)), joint = smoothstep(0.93, 0.99, fract(row)).max(smoothstep(0.95, 0.99, fract(at)));
  stone.colorNode = QUALITY.simpleMaterials ? vec3(0.27, 0.26, 0.24)
    : mix(vec3(0.21, 0.205, 0.19), vec3(0.36, 0.345, 0.31), hash(row.floor().mul(31).add(at.floor()))).mul(float(1).sub(joint.mul(0.45)));
  snowyStreet(timber, { cover: 0.9, top: true }); snowyStreet(stone, { cover: 0.9, top: true });
  for (const m of [timber, steel, stone, bars]) m.userData.solid = true; // (they cast shadows: js/city-grid.js mergeCollections)
  return (mats = { timber, steel, bars, stone });
}

/**
 * A bridge's piece as js/city-grid.js cuts them, between a and b ({ x, z, y: the deck's height }), square across `n` (unit, to the
 * right). part(material, width, top, bottom, offset, from, to): a box along it, `from` and `to` metres from a, its heights
 * from the deck; panel(material, offset, from, to, bottom, top): an upright face. uv in metres.
 */
export function pieceBuilder(a, b, n, emit, start = 0) {
  const L = Math.hypot(b.x - a.x, b.z - a.z) || 1e-6, P = (s, o, y) => [a.x + ((b.x - a.x) * s) / L + n.x * o, a.y + ((b.y - a.y) * s) / L + y, a.z + ((b.z - a.z) * s) / L + n.z * o];
  const geometry = (faces) => {
    const pos = [], nor = [], tex = [];
    for (const [q, uvs] of faces) {
      const u = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]], v = [q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]];
      let m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...m) || 1; m = m.map((w) => w / l);
      for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...q[i]); nor.push(...m); tex.push(...uvs[i]); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
    return g;
  };
  return {
    L,
    part(material, width, top, bottom, offset = 0, from = 0, to = L) {
      const o0 = offset - width / 2, o1 = offset + width / 2, A = start + from, B = start + to;
      emit(material, geometry([
        [[P(from, o0, top), P(to, o0, top), P(to, o1, top), P(from, o1, top)].reverse(), [[A, o1], [B, o1], [B, o0], [A, o0]]],
        [[P(from, o0, bottom), P(to, o0, bottom), P(to, o1, bottom), P(from, o1, bottom)], [[A, o0], [B, o0], [B, o1], [A, o1]]],
        [[P(from, o1, bottom), P(to, o1, bottom), P(to, o1, top), P(from, o1, top)], [[A, bottom], [B, bottom], [B, top], [A, top]]],
        [[P(to, o0, bottom), P(from, o0, bottom), P(from, o0, top), P(to, o0, top)], [[B, bottom], [A, bottom], [A, top], [B, top]]],
        [[P(from, o0, bottom), P(from, o1, bottom), P(from, o1, top), P(from, o0, top)], [[o0, bottom], [o1, bottom], [o1, top], [o0, top]]],
        [[P(to, o1, bottom), P(to, o0, bottom), P(to, o0, top), P(to, o1, top)], [[o1, bottom], [o0, bottom], [o0, top], [o1, top]]]
      ]));
    },
    panel(material, offset, from, to, bottom, top) {
      emit(material, geometry([[[P(from, offset, bottom), P(to, offset, bottom), P(to, offset, top), P(from, offset, top)], [[start + from, bottom], [start + to, bottom], [start + to, top], [start + from, top]]]]));
    }
  };
}
/** The railing of `kind` along an edge at `offset`, from–to metres */
export function railing(k, M, kind, offset, from, to, concrete) {
  const l = to - from, posts = (every, w, top, bottom, m) => { const n = Math.max(1, Math.round(l / every)); for (let i = 0; i <= n; i++) { const s = from + (l * i) / n; k.part(m, w, top, bottom, offset, Math.max(0, s - w / 2), Math.min(k.L, s + w / 2)); } };
  if (kind === 'timber') {
    posts(1.7, 0.12, 1.02, -0.3, M.timber);
    k.part(M.timber, 0.13, 1.1, 1.0, offset, from, to); k.part(M.timber, 0.06, 0.62, 0.5, offset, from, to);
    return;
  }
  k.part(concrete, 0.4, 0.2, -0.32, offset, from, to); // (the kerb beam)
  if (kind === 'guard') {
    posts(2, 0.1, 0.8, 0.15, M.steel);
    k.part(M.steel, 0.07, 0.8, 0.48, offset, from, to); k.part(M.steel, 0.07, 1.12, 1.05, offset, from, to);
    posts(2, 0.05, 1.08, 0.78, M.steel);
  } else {
    posts(2, 0.07, 1.1, 0.15, M.steel);
    k.part(M.steel, 0.07, 1.14, 1.08, offset, from, to); k.part(M.steel, 0.04, 0.32, 0.28, offset, from, to);
    k.panel(M.bars, offset, from, to, 0.3, 1.09);
  }
}
/** The span between two edges at `half`: what carries the deck. `clear`: m of air under it here */
export function span(k, M, look, half, clear, concrete) {
  if (look.type === 'timber') {
    k.part(M.timber, half * 2, 0.105, 0.02); // (the planks over what the path's own surface lays there)
    if (clear < 0.5) return;
    const deep = Math.min(look.slab, clear - 0.1), n = half > 2.4 ? 4 : half > 1.4 ? 3 : 2, w = look.heavy ? 0.3 : 0.2;
    for (let i = 0; i < n; i++) k.part(M.timber, w, 0.0, -deep, -half + 0.3 + ((2 * half - 0.6) * i) / (n - 1));
    return;
  }
  if (clear > 0.35) k.part(concrete, half * 2, -0.02, -Math.min(look.slab, Math.max(0.3, clear - 0.1)));
}

// --- The railway's -----------------------------------------------------------------------------------------------------------
/** A steel bridge: `clear` m of air under the deck */
export function girder(k, M, clear, concrete, total) {
  const deep = Math.max(0.5, Math.min(total > 25 ? 2 : 1.35, clear - 0.9));
  k.part(M.steel, 3.9, -0.06, -0.2);
  for (const e of [-1, 1]) {
    k.part(M.steel, 0.07, -0.2, -0.2 - deep, e * 0.95); k.part(M.steel, 0.42, -0.2 - deep, -0.27 - deep, e * 0.95);
    const n = Math.max(1, Math.round(k.L / 1.4)); for (let i = 0; i <= n; i++) k.part(M.steel, 0.26, -0.22, -0.2 - deep, e * 1.08, Math.min(k.L - 0.05, (k.L * i) / n), Math.min(k.L, (k.L * i) / n + 0.05)); // (its stiffeners)
    const p = Math.max(1, Math.round(k.L / 2)); for (let i = 0; i <= p; i++) k.part(M.steel, 0.06, 1.05, -0.1, e * 1.88, Math.min(k.L - 0.06, (k.L * i) / p), Math.min(k.L, (k.L * i) / p + 0.06));
    for (const y of [1.08, 0.55]) k.part(M.steel, 0.05, y, y - 0.05, e * 1.88);
  }
  void concrete;
}
/** One bay of a viaduct: half a pier, the arch, half a pier; `ground(s)` m under the deck at s metres along */
export function arch(k, M, ground, emit, a, b, n) {
  const L = k.L, W = 3.9, pier = Math.min(2.2, L * 0.18), r = (L - pier) / 2, crown = 1.1, seg = 14, low = (s) => Math.min(-crown - 0.4, -ground(s) - 0.8);
  const at = (s, o, y) => [a.x + ((b.x - a.x) * s) / L + n.x * o, a.y + ((b.y - a.y) * s) / L + y, a.z + ((b.z - a.z) * s) / L + n.z * o];
  const pos = [], nor = [], tex = [];
  const quad = (q, t) => { const u = q[1].map((v, i) => v - q[0][i]), v = q[3].map((w, i) => w - q[0][i]); let m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...m) || 1; m = m.map((w) => w / l); for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...q[i]); nor.push(...m); tex.push(...t[i]); } };
  // the underside's line: down the pier, over the arch, down the next pier
  const line = [[pier / 2, Math.min(low(0), -crown - r)]];
  for (let i = 0; i <= seg; i++) { const w = Math.PI * (1 - i / seg); line.push([L / 2 + Math.cos(w) * r, -crown - r + Math.sin(w) * r]); }
  line.push([L - pier / 2, Math.min(low(L), -crown - r)]);
  const base = [low(0), low(L)], full = [[0, base[0]], [pier / 2, base[0]], ...line.slice(1, -1), [L - pier / 2, base[1]], [L, base[1]]];
  for (const e of [-1, 1]) for (let i = 1; i < full.length; i++) {
    const [s0, y0] = full[i - 1], [s1, y1] = full[i]; if (s1 - s0 < 1e-4) continue;
    const q = [at(s0, (e * W) / 2, y0), at(s1, (e * W) / 2, y1), at(s1, (e * W) / 2, -0.02), at(s0, (e * W) / 2, -0.02)], t = [[s0, y0], [s1, y1], [s1, 0], [s0, 0]];
    quad(e > 0 ? q : [...q].reverse(), e > 0 ? t : [...t].reverse());
  }
  for (let i = 1; i < full.length - 1; i++) { const [s0, y0] = full[i], [s1, y1] = full[Math.min(full.length - 1, i + 1)]; if (i + 1 >= full.length - 1 && s1 - s0 > pier) continue; quad([at(s0, -W / 2, y0), at(s1, -W / 2, y1), at(s1, W / 2, y1), at(s0, W / 2, y0)], [[0, y0], [0, y1], [W, y1], [W, y0]]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
  emit(M.stone, g);
  k.part(M.stone, W + 0.5, -0.02, -0.4);
  for (const e of [-1, 1]) for (const y of [1.08, 0.55]) k.part(M.steel, 0.05, y, y - 0.05, e * 2.05);
  for (const e of [-1, 1]) { const p = Math.max(1, Math.round(L / 2)); for (let i = 0; i < p; i++) k.part(M.steel, 0.06, 1.05, -0.1, e * 2.05, (L * i) / p, (L * i) / p + 0.06); }
}
