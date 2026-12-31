import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { painted } from './missions-props.js';
import { attribute, mix, smoothstep } from 'three/tsl';
import { mirrorsSurround, surroundNode, vehicleMaterial } from './surround-reflections.js';

// js/motorbike.js
// A touring enduro of the kind that fills the Alpine passes in summer, no maker's model: 2.2 m long, wheels of 19 and 17
// inches, the tall screen, the beak, a boxer's two cylinders out to the sides, the exhaust on the left, aluminium panniers.
// Built in code, standing upright, the front wheel towards +z, the ground at y = 0; two draws (paint and metal; the glass).
//   createTourer({ paint, dark, steer, broken }) — broken: how it lies after a slide (the screen gone, a mirror off, a pannier
//   and a lever missing, the front turned in); js/missions-toeff.js lays it on its side.

const V = (a) => new THREE.Vector3(...a);
const box = (w, h, d, hex, x, y, z, rx = 0, ry = 0, rz = 0) => painted(new THREE.BoxGeometry(w, h, d), hex).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
function tube(points, r, hex, seg = 14, round = 8) { return painted(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(V)), seg, r, round, false), hex); }
function rod(a, b, r, hex, r2 = r, round = 8) {
  const A = V(a), D = V(b).sub(A), L = D.length();
  return painted(new THREE.CylinderGeometry(r2, r, L, round), hex).translate(0, L / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize())).translate(A.x, A.y, A.z);
}
/** A body lofted through sections [z, y, halfWidth, halfHeight, power]: superellipses, closed at the ends */
function loft(rows, hex, seg = 18) {
  const pos = [], idx = [], e = (v, p) => Math.sign(v) * Math.abs(v) ** p;
  rows.forEach(([z, y, w, h, p = 0.75], i) => {
    for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2; pos.push(e(Math.cos(a), p) * w, y + e(Math.sin(a), p) * h, z); }
    if (i) for (let k = 0; k < seg; k++) { const a = (i - 1) * (seg + 1) + k, b = i * (seg + 1) + k; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  });
  for (const [i, turn] of [[0, 1], [rows.length - 1, 0]]) { const o = i * (seg + 1); for (let k = 1; k < seg - 1; k++) idx.push(o, turn ? o + k + 1 : o + k, turn ? o + k : o + k + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return painted(g, hex);
}
const BLACK = 0x141518, RUBBER = 0x101113, STEEL = 0xa9b0b7, ALU = 0xc6cbd0, GOLD = 0xb08a3c;
function wheel(z, r, wide, discs) {
  const p = [painted(new THREE.TorusGeometry(r - wide / 2, wide / 2, 10, 36), RUBBER), painted(new THREE.TorusGeometry(r - wide - 0.006, 0.014, 6, 36), BLACK)];
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, s = i % 2 ? 1 : -1, q = a + s * 0.16; p.push(rod([Math.cos(a) * 0.045, Math.sin(a) * 0.045, s * 0.028], [Math.cos(q) * (r - wide), Math.sin(q) * (r - wide), 0], 0.0035, ALU, 0.0035, 4)); }
  p.push(painted(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 14).rotateX(Math.PI / 2), BLACK));
  for (const s of discs) p.push(painted(new THREE.RingGeometry(0.095, 0.148, 30).translate(0, 0, s * 0.062), STEEL), painted(new THREE.RingGeometry(0.095, 0.148, 30).rotateY(Math.PI).translate(0, 0, s * 0.06), STEEL));
  return p.map((g) => g.rotateY(Math.PI / 2).translate(0, r, z));
}

/** Paint and metal; where it mirrors what is about it, the tyres, the seat and the black plastic stay dull (told by their colour) */
function skin() {
  const m = vehicleMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.35, side: THREE.DoubleSide });
  if (surroundNode()) { const c = attribute('color', 'vec3'); m.roughnessNode = mix(0.6, 0.26, smoothstep(0.03, 0.08, c.r.max(c.g).max(c.b))); }
  return mirrorsSurround(m);
}

export function createTourer({ paint = 0xc8281e, dark = 0x24282d, steer = 0, broken = false } = {}) {
  const FRONT = 0.76, REAR = -0.75, R = 0.335, parts = [], glass = [];
  // --- the frame's middle: engine, tank, seat, tail
  parts.push(...wheel(REAR, 0.325, 0.15, [-1]));
  parts.push(loft([[-0.2, 0.42, 0.1, 0.12], [-0.1, 0.42, 0.15, 0.17], [0.12, 0.42, 0.15, 0.17], [0.26, 0.45, 0.1, 0.13]], 0x3a3e44)); // the crankcase
  for (const s of [1, -1]) { // the boxer's cylinders with their fins and covers
    const short = broken && s > 0 ? 0.4 : 1; // (the side it slid on is ground down)
    for (let i = 0; i < 6; i++) parts.push(box(0.012, 0.15, 0.17, 0x565c63, s * (0.17 + i * 0.022 * short), 0.41, 0.06 + s * 0.02));
    parts.push(loft([[-0.1, 0, 0.055, 0.075], [0.1, 0, 0.055, 0.075]], 0x8b9198, 12).translate(s * (short < 1 ? 0.25 : 0.34), 0.41, 0.06 + s * 0.02), box(0.2, 0.012, 0.012, 0x23262a, s * 0.24, 0.34, 0.16));
    parts.push(tube([[s * 0.3, 0.38, 0.15], [s * 0.26, 0.26, 0.2], [s * 0.12, 0.2, 0.08], [0.06, 0.2, -0.2]], 0.021, 0x8a7a66));
    parts.push(rod([s * 0.12, 0.3, -0.2], [s * 0.25, 0.3, -0.2], 0.012, BLACK), box(0.09, 0.022, 0.05, BLACK, s * 0.23, 0.31, -0.2)); // the footrests
    parts.push(box(0.02, 0.18, 0.26, dark, s * 0.135, 0.68, 0.04, 0, s * 0.06), tube([[s * 0.09, 0.72, 0.3], [s * 0.13, 0.6, 0.05], [s * 0.11, 0.5, -0.24]], 0.016, 0x2a2d31));
  }
  parts.push(tube([[0.06, 0.2, -0.2], [0.13, 0.22, -0.42], [0.16, 0.36, -0.62]], 0.026, 0x8a7a66), loft([[-0.98, 0.52, 0.05, 0.06], [-0.94, 0.51, 0.058, 0.068], [-0.6, 0.39, 0.052, 0.062], [-0.55, 0.37, 0.03, 0.035]], ALU, 14).translate(0.17, 0, 0)); // the exhaust
  parts.push(loft([[-0.12, 0.86, 0.09, 0.07], [0.0, 0.89, 0.15, 0.11], [0.16, 0.91, 0.19, 0.13], [0.3, 0.89, 0.18, 0.12], [0.4, 0.85, 0.12, 0.09]], paint)); // the tank
  parts.push(loft([[-0.76, 0.86, 0.1, 0.035], [-0.62, 0.87, 0.13, 0.05], [-0.42, 0.87, 0.14, 0.055], [-0.34, 0.835, 0.13, 0.05], [-0.14, 0.83, 0.1, 0.05], [-0.06, 0.86, 0.07, 0.03]], BLACK)); // the seat
  parts.push(loft([[-0.98, 0.8, 0.05, 0.025], [-0.78, 0.79, 0.1, 0.04], [-0.3, 0.76, 0.12, 0.05]], dark), box(0.13, 0.035, 0.02, 0xa3131a, 0, 0.8, -0.985)); // the tail with its lamp
  parts.push(box(0.17, 0.14, 0.01, 0xe9ecee, 0, 0.58, -1.02, -0.25), rod([0, 0.76, -0.94], [0, 0.6, -1.01], 0.012, BLACK)); // the plate
  parts.push(tube([[0.075, 0.42, -0.18], [0.1, 0.36, -0.45], [0.1, 0.325, REAR]], 0.03, BLACK), rod([0, 0.7, -0.24], [0.03, 0.4, -0.4], 0.026, GOLD)); // the single swing arm, its strut
  parts.push(tube([[-0.13, 0.84, -0.4], [-0.15, 0.9, -0.62], [-0.12, 0.9, -0.9], [0.12, 0.9, -0.9], [0.15, 0.9, -0.62], [0.13, 0.84, -0.4]], 0.013, 0x2b2e33, 24, 6)); // the rack
  for (const s of broken ? [-1] : [1, -1]) parts.push(box(0.2, 0.33, 0.42, ALU, s * 0.33, 0.62, -0.62), box(0.215, 0.05, 0.435, 0x2b2e33, s * 0.33, 0.8, -0.62), box(0.01, 0.06, 0.12, 0x2b2e33, s * 0.435, 0.66, -0.62));
  // --- the front, turned about the steering head
  const front = [...wheel(FRONT, R, 0.11, [1, -1])], glassFront = [];
  for (const s of [1, -1]) front.push(rod([s * 0.1, R, FRONT], [s * 0.1, 0.7, 0.6], 0.026, GOLD), rod([s * 0.1, 0.66, 0.615], [s * 0.1, 0.95, 0.5], 0.031, BLACK), box(0.03, 0.09, 0.06, BLACK, s * 0.075, 0.45, 0.63));
  front.push(box(0.26, 0.035, 0.09, BLACK, 0, 0.94, 0.5, -0.38), box(0.24, 0.035, 0.08, BLACK, 0, 0.77, 0.565, -0.38));
  front.push(tube([[-0.42, 1.09, 0.3], [-0.3, 1.1, 0.36], [-0.13, 1.03, 0.45], [0, 1.0, 0.47], [0.13, 1.03, 0.45], [0.3, 1.1, 0.36], [0.42, 1.09, 0.3]], 0.013, BLACK, 24));
  for (const s of [1, -1]) {
    front.push(rod([s * 0.3, 1.1, 0.36], [s * 0.43, 1.088, 0.29], 0.018, 0x1b1d20), rod([s * 0.27, 1.09, 0.41], [s * 0.42, 1.075, 0.35], 0.007, STEEL), box(0.03, 0.1, 0.16, dark, s * 0.4, 1.08, 0.4, 0, -s * 0.5));
    if (!(broken && s > 0)) front.push(rod([s * 0.25, 1.1, 0.38], [s * 0.31, 1.27, 0.38], 0.007, BLACK), loft([[0.355, 0, 0.065, 0.045], [0.38, 0, 0.075, 0.055], [0.41, 0, 0.04, 0.03]], BLACK, 12).translate(s * 0.34, 1.29, 0));
  }
  front.push(loft([[1.02, 0.79, 0.015, 0.008], [0.88, 0.84, 0.07, 0.02], [0.68, 0.87, 0.1, 0.04], [0.5, 0.87, 0.09, 0.05]], paint)); // the beak
  front.push(loft([[0.72, 0.93, 0.05, 0.03], [0.66, 0.96, 0.13, 0.075], [0.52, 0.98, 0.15, 0.09]], dark), box(0.15, 0.06, 0.02, 0xf4f6f7, 0.045, 0.955, 0.705, -0.2)); // the headlamps' face
  if (!broken) {
    const g = new THREE.PlaneGeometry(0.34, 0.36, 6, 4), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), n = 1 - 0.3 * Math.max(0, y / 0.18) ** 2; a.setXYZ(i, x * n, y, -x * x * 2.6 - (y + 0.18) * 0.45); }
    g.computeVertexNormals();
    glassFront.push(painted(g, 0x9fb4c0).translate(0, 1.2, 0.64));
  }
  const turn = (g) => g.translate(0, 0, -0.5).rotateY(steer).translate(0, 0, 0.5);
  parts.push(...front.map(turn)); glass.push(...glassFront.map(turn));
  const group = new THREE.Group();
  group.name = 'Motorbike';
  const body = new THREE.Mesh(mergeGeometries(parts), skin());
  body.castShadow = body.receiveShadow = true;
  group.add(body);
  if (glass.length) group.add(new THREE.Mesh(mergeGeometries(glass), mirrorsSurround(vehicleMaterial({ vertexColors: true, transparent: true, opacity: 0.35, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false }), { outside: true })));
  for (const g of parts.concat(glass)) g.dispose();
  return group;
}

/** A full-face helmet: { group } standing on its rim, looking to +z */
export function createHelmet(hex = 0xf1f2f0) {
  const shell = new THREE.SphereGeometry(0.145, 22, 16, 0, Math.PI * 2, 0, 2.35).scale(0.92, 1, 1.08);
  const a = shell.attributes.position;
  for (let i = 0; i < a.count; i++) if (a.getY(i) < -0.02 && a.getZ(i) > 0.02) a.setZ(i, a.getZ(i) * 1.1); // (the chin bar)
  shell.computeVertexNormals();
  const visor = new THREE.SphereGeometry(0.149, 18, 6, 0.62, 1.9, 1.28, 0.5).scale(0.93, 1, 1.1);
  const mesh = new THREE.Mesh(mergeGeometries([painted(shell, hex), painted(visor, 0x15181d), painted(new THREE.TorusGeometry(0.1, 0.018, 8, 22).rotateX(Math.PI / 2).translate(0, -0.1, 0), 0x17181b)]), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.05, side: THREE.DoubleSide }));
  mesh.castShadow = true;
  mesh.name = 'BikeHelmet';
  return mesh;
}
