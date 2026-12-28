// js/character/gear.js
// What people hold, ride and stand on in the studio's sports: simple props with their grip or their foot at the origin.
// A stick (pole, club, paddle) runs from the hand along -y; what one stands on lies along +z.
import { STANCE, carvingBoard, carvingSki } from '../mission-people.js';
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const mats = new Map();
const mat = (hex, rough = 0.5, metal = 0) => { const k = `${hex},${rough},${metal}`; if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal, side: THREE.DoubleSide })); return mats.get(k); };
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const tube = (a, b, r, r2 = r, seg = 10) => { const A = V(...a), D = V(...b).sub(A), l = D.length(); return new THREE.CylinderGeometry(r2, r, l, seg).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, D.normalize())).translate(A.x, A.y, A.z); };
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const group = (...list) => { const g = new THREE.Group(); for (const [geo, m] of list) { const k = new THREE.Mesh(geo, m); k.castShadow = k.receiveShadow = true; g.add(k); } return g; };
/** A plank along +z, bent up at its ends: width(t), rise(t), t from 0 (tail) to 1 (tip) */
function plank(length, width, rise, thick = 0.012, from = -0.45, rows = 40) {
  const pos = [], idx = [];
  for (let i = 0; i <= rows; i++) { const t = i / rows, w = width(t) / 2, y = rise(t), z = (from + t) * length; pos.push(-w, y, z, w, y, z, w, y + thick, z, -w, y + thick, z); }
  for (let i = 0; i < rows; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); idx.push(a, a + 4, b, b, a + 4, b + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}
const pole = (length, hex, basket = 0.045) => group([tube([0, 0.05, 0], [0, -0.09, 0], 0.016, 0.017), mat(0x15161a, 0.8)], [tube([0, -0.08, 0], [0, -length + 0.05, 0], 0.0075, 0.0055), mat(hex, 0.35, 0.3)], [new THREE.CylinderGeometry(basket, basket * 0.6, 0.012, 14).translate(0, -length + 0.07, 0), mat(0x15161a, 0.7)], [tube([0, -length + 0.06, 0], [0, -length, 0], 0.004, 0.002), mat(0xb8bec6, 0.3, 0.9)]);
const round = (t, k = 0.06) => Math.sqrt(Math.max(0, 1 - Math.max(0, (k - t) / k, (t - 1 + k) / k) ** 2));

export const GEAR = {
  // (the game's own, js/mission-people.js: base at y = 0, the boot's middle at z = 0)
  skis: () => { const g = carvingSki(); return [1, 2].map(() => group([g.top, mat(0xd8402a, 0.3)], [g.shovel, mat(0xf0efe8, 0.3)], [g.side, mat(0x15161a, 0.6)], [g.binding, mat(0x8e949c, 0.4, 0.5)], [g.stripe, mat(0xb9bec6, 0.35, 0.4)])); },
  skiPoles: () => [1, 2].map(() => pole(1.12, 0x23272e)),
  hikingPoles: () => [1, 2].map(() => pole(1.12, 0x2f6d8c, 0.026)),
  xcSkis: () => [1, 2].map(() => group([plank(2, (t) => 0.044 * round(t, 0.04), (t) => 0.09 * Math.max(0, (t - 0.88) / 0.12) ** 2), mat(0xf2f2ef, 0.3)], [box(0.04, 0.014, 0.22, 0, 0.018, -0.04), mat(0xe0302a, 0.5)])),
  xcPoles: () => [1, 2].map(() => pole(1.46, 0x1d1f24, 0.03)),
  snowboard: () => { const g = carvingBoard(), feet = [STANCE, -STANCE]; return [group([g.top, mat(0x2b7f9e, 0.35)], [g.side, mat(0x202328, 0.6)], [g.graphic, mat(0xb9bec6, 0.4, 0.4)], [g.binding, mat(0x8e949c, 0.45, 0.4)],
    [mergeGeometries(feet.flatMap((z) => [new THREE.CylinderGeometry(0.085, 0.07, 0.22, 12, 1, true, -0.95, 1.9).rotateY(Math.PI / 2).translate(0.075, 0.13, z), box(0.045, 0.018, 0.115, -0.1, 0.1, z), box(0.045, 0.02, 0.12, -0.03, 0.16, z)])), new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: 0.6, side: THREE.DoubleSide })])]; },
  skateboard: () => [group([plank(0.82, (t) => 0.205 * round(t, 0.16), (t) => 0.095 + 0.05 * Math.max(0, Math.abs(t * 2 - 1) - 0.66) ** 1.5 * 5, 0.012, -0.5), mat(0x8a5a34, 0.6)], [mergeGeometries([-1, 1].map((s) => box(0.11, 0.03, 0.05, 0, 0.068, s * 0.21))), mat(0xb6bcc4, 0.35, 0.9)], [mergeGeometries([-1, 1].flatMap((s) => [-1, 1].map((x) => new THREE.CylinderGeometry(0.028, 0.028, 0.034, 16).rotateZ(Math.PI / 2).translate(x * 0.088, 0.028, s * 0.21)))), mat(0xf0e9da, 0.5)])],
  blades: () => [1, 2].map(() => group([mergeGeometries([box(0.004, 0.024, 0.29, 0, -0.03, 0.045), tube([0, -0.016, -0.08], [0, -0.016, 0.17], 0.006)]), mat(0xd0d8e0, 0.2, 0.9)], [mergeGeometries([box(0.026, 0.034, 0.05, 0, -0.004, 0.12), box(0.026, 0.034, 0.05, 0, -0.004, -0.04)]), mat(0x22252b, 0.5)])),
  hockeyStick: () => [group([tube([0, 0.32, 0], [0, -1.02, 0], 0.013, 0.013, 6), mat(0x1c1e23, 0.5)], [tube([0, 0.32, 0], [0, 0.18, 0], 0.017, 0.017, 6), mat(0xf0f0ec, 0.9)], [box(0.012, 0.07, 0.3, 0, -1.03, 0.14), mat(0xe4c328, 0.6)])],
  puck: () => [group([new THREE.CylinderGeometry(0.038, 0.038, 0.025, 20), mat(0x101114, 0.7)])],
  golfClub: () => [group([tube([0, 0.12, 0], [0, -0.16, 0], 0.0135, 0.012), mat(0x17181b, 0.85)], [tube([0, -0.16, 0], [0, -1, 0], 0.0055, 0.0045), mat(0xc4cad2, 0.25, 0.95)], [new THREE.SphereGeometry(0.048, 18, 12).scale(1.05, 0.62, 1.2).translate(0, -1.0, 0.035), mat(0x1c2027, 0.25)])],
  ball: () => [group([new THREE.SphereGeometry(0.0215, 16, 12), mat(0xffffff, 0.4)])],
  bike: () => {
    const R = 0.345, black = mat(0x16181c, 0.6), frame = mat(0xd23b27, 0.35), steel = mat(0xb9c0c8, 0.25, 0.9), wheel = () => group([new THREE.TorusGeometry(R - 0.02, 0.024, 10, 44).rotateY(Math.PI / 2), black], [mergeGeometries([...Array(14).keys()].map((i) => { const a = (i / 14) * Math.PI * 2; return tube([i % 2 ? 0.02 : -0.02, 0, 0], [0, Math.cos(a) * (R - 0.04), Math.sin(a) * (R - 0.04)], 0.0012, 0.0012, 4); })), steel]);
    const g = group([mergeGeometries([tube([0, 0.82, -0.24], [0, 0.29, -0.06], 0.017), tube([0, 0.8, -0.23], [0, 0.88, 0.36], 0.018), tube([0, 0.29, -0.06], [0, 0.82, 0.39], 0.022), ...[1, -1].flatMap((x) => [tube([x * 0.05, R, -0.5], [x * 0.012, 0.76, -0.22], 0.009), tube([x * 0.05, R, -0.5], [x * 0.02, 0.29, -0.06], 0.01)])]), frame], [mergeGeometries([tube([0, 0.96, -0.29], [0, 0.8, -0.235], 0.014), box(0.14, 0.035, 0.26, 0, 0.965, -0.27)]), black]);
    const rear = wheel(), fork = new THREE.Group(), front = wheel(), crank = new THREE.Group();
    rear.position.set(0, R, -0.5); front.position.set(0, R, 0.58);
    fork.add(front, group([mergeGeometries([1, -1].map((x) => tube([x * 0.055, R, 0.58], [x * 0.045, 0.78, 0.42], 0.014))), black], [mergeGeometries([tube([0, 0.76, 0.41], [0, 0.98, 0.34], 0.017), tube([-0.33, 1.0, 0.36], [0.33, 1.0, 0.36], 0.0125)]), steel], [mergeGeometries([1, -1].map((x) => tube([x * 0.21, 1.0, 0.36], [x * 0.34, 1.0, 0.36], 0.017))), black]));
    for (const x of [1, -1]) crank.add(group([mergeGeometries([tube([x * 0.04, 0, 0], [x * 0.06, -x * 0.17, 0], 0.011), box(0.09, 0.016, 0.07, x * 0.115, -x * 0.17, 0)]), black]));
    crank.add(group([new THREE.TorusGeometry(0.085, 0.006, 6, 30).rotateY(Math.PI / 2).translate(-0.045, 0, 0), steel])); crank.position.set(0, 0.29, -0.06);
    g.add(rear, fork, crank); g.userData = { rear, front, crank, fork, R };
    return [g];
  },
  sled: () => [group([mergeGeometries([1, -1].flatMap((x) => { const curve = new THREE.CatmullRomCurve3([V(x * 0.17, 0.018, -0.5), V(x * 0.17, 0.018, 0.3), V(x * 0.17, 0.1, 0.5), V(x * 0.17, 0.27, 0.56), V(x * 0.17, 0.32, 0.46)]); return [new THREE.TubeGeometry(curve, 28, 0.016, 8), ...[-0.4, -0.05, 0.28].map((z) => tube([x * 0.17, 0.02, z], [x * 0.14, 0.27, z], 0.014))]; })), mat(0xa9713c, 0.6)], [mergeGeometries([-0.13, -0.078, -0.026, 0.026, 0.078, 0.13].map((x) => box(0.036, 0.018, 0.92, x, 0.282, -0.04))), mat(0xc08a4e, 0.6)], [mergeGeometries([1, -1].map((x) => box(0.03, 0.006, 1.0, x * 0.17, 0.004, 0))), mat(0x8c9198, 0.3, 0.9)])],
  wakeboard: () => [group([plank(1.38, (t) => 0.42 * round(t, 0.24), (t) => 0.12 * (t * 2 - 1) ** 2, 0.022, -0.5), mat(0xf2a51f, 0.35)], [mergeGeometries([-1, 1].map((s) => box(0.3, 0.06, 0.13, 0, 0.05, s * 0.28))), mat(0x17181c, 0.7)])],
  handle: () => [group([tube([-0.17, 0, 0], [0.17, 0, 0], 0.014), mat(0x1a1b1f, 0.8)], [mergeGeometries([1, -1].map((x) => tube([x * 0.16, 0, 0], [0, 0.02, 0.5], 0.004)).concat(tube([0, 0.02, 0.5], [0, 0.35, 9], 0.004))), mat(0xe5e2d4, 0.8)])],
  wing: () => {
    const pos = [], idx = [], N = 36, half = 4.3; for (let i = 0; i <= N; i++) { const a = ((i / N) * 2 - 1) * 1.02, chord = 1.9 * Math.cos(a * 1.25) ** 0.5; for (const [z, lift] of [[0.5, 0], [0.2, 0.2], [-0.5, 0.02]]) pos.push(Math.sin(a) * half * 1.1, 4.4 * Math.cos(a) + 1.5 + lift, z * chord + 0.25); }
    for (let i = 0; i < N; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const lines = []; for (const x of [1, -1]) for (let i = 1; i < 6; i++) for (const z of [0.7, -0.3]) { const a = (x * i * 1.02) / 5.4; lines.push(tube([x * 0.2, 0, 0], [Math.sin(a) * half * 1.1, 4.4 * Math.cos(a) + 1.5, z], 0.003, 0.003, 3)); }
    return [group([g, mat(0xe2512b, 0.7)], [mergeGeometries(lines), mat(0xe8e6dc, 0.7)], [mergeGeometries([box(0.36, 0.5, 0.2, 0, -0.42, -0.22), box(0.34, 0.1, 0.36, 0, -0.6, 0.02)]), mat(0x23262d, 0.8)])];
  },
  brakes: () => [1, 2].map(() => group([tube([-0.045, 0, 0], [0.045, 0, 0], 0.011), mat(0xe2512b, 0.6)], [tube([0, 0, 0], [0, 1, 0], 0.0022, 0.0022, 4), mat(0xe8e6dc, 0.7)])),
  chair: () => [group([mergeGeometries([box(0.42, 0.035, 0.42, 0, 0.445, -0.02), box(0.42, 0.34, 0.03, 0, 0.75, -0.22)]), mat(0xb98a55, 0.6)], [mergeGeometries([1, -1].flatMap((x) => [tube([x * 0.18, 0.44, 0.16], [x * 0.2, 0, 0.19], 0.013), tube([x * 0.18, 0.9, -0.23], [x * 0.2, 0, -0.24], 0.013)])), mat(0x2a2c31, 0.4, 0.6)])],
  phone: () => [group([box(0.072, 0.15, 0.009), mat(0x111216, 0.2)])]
};
