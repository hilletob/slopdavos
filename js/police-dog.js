import * as THREE from 'three/webgpu';
import { attribute, uniform } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { painted } from './missions-props.js';

// js/police-dog.js
// Ayla, the tracking dog (js/missions-polizei.js): a shepherd of 0.62 m at the shoulder in her harness, built in code: the
// trunk, the neck with the head, the tail in two parts and four legs of three, each a mesh on its joint. pose() moves them by
// how fast she goes and what she makes of the scent (js/missions-data-polizei.js stepTrack: nose, tail, pull, ears).

const BLACK = 0x121011, BLUE = 0x1f3f9c;
/** A body through sections [z, y, half width, half height]; `hex(i, a)`: its colour by section and angle */
function hide(rows, hex, seg = 14) {
  const pos = [], idx = [], col = [], c = new THREE.Color();
  rows.forEach(([z, y, w, h], i) => {
    for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2; pos.push(Math.cos(a) * w, y + Math.sin(a) * h, z); c.setHex(hex(i, a)); col.push(c.r, c.g, c.b); }
    if (i) for (let k = 0; k < seg; k++) { const a = (i - 1) * (seg + 1) + k, b = i * (seg + 1) + k; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  });
  for (const [i, turn] of [[0, 1], [rows.length - 1, 0]]) { const o = i * (seg + 1); for (let k = 1; k < seg - 1; k++) idx.push(o, turn ? o + k + 1 : o + k, turn ? o + k : o + k + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const flat = g.toNonIndexed(); g.dispose();
  flat.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(flat.attributes.position.count * 2), 2));
  return flat;
}
const back = (top, side, belly) => (_i, a) => (Math.sin(a) > 0.35 ? top : Math.sin(a) > -0.45 ? side : belly);

/** Another dog than her: its colours, `harness` false (js/missions-post.js) */
export function createDog({ harness = true, coat: COAT = 0x8a5a2c, saddle: SADDLE = 0x1f1a17, pale: PALE = 0xb98a55 } = {}) {
  const mat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, side: THREE.DoubleSide }), glow = uniform(0); // (glow: a lamp's light on her, js/missions-polizei.js)
  mat.emissiveNode = attribute('color', 'vec3').mul(glow);
  const mesh = (parts) => { const m = new THREE.Mesh(mergeGeometries(parts), mat); for (const g of parts) g.dispose(); m.castShadow = m.receiveShadow = true; return m; };
  const root = new THREE.Group(), body = new THREE.Group();
  root.name = 'PoliceDog';
  root.add(body);
  // the trunk, the origin on the ground under its middle; +z ahead
  const trunk = mesh([
    hide([[-0.44, 0.56, 0.03, 0.05], [-0.4, 0.55, 0.075, 0.09], [-0.28, 0.545, 0.1, 0.115], [-0.1, 0.545, 0.1, 0.12], [0.08, 0.53, 0.115, 0.145], [0.22, 0.52, 0.12, 0.155], [0.32, 0.54, 0.1, 0.135], [0.4, 0.57, 0.065, 0.09]], back(SADDLE, COAT, PALE), 16),
    // the harness: round the chest, over the back, the handle with its ring; its lettering is a pale strip
    ...(harness ? [painted(new THREE.TorusGeometry(0.145, 0.017, 6, 24).scale(0.86, 1.1, 1).translate(0, 0.525, 0.12), BLUE), painted(new THREE.TorusGeometry(0.13, 0.016, 6, 22).scale(0.82, 1.0, 1).rotateX(0.55).translate(0, 0.56, 0.31), BLUE),
    painted(new THREE.BoxGeometry(0.1, 0.024, 0.26), BLUE).translate(0, 0.685, 0.17), painted(new THREE.BoxGeometry(0.012, 0.075, 0.2), BLUE).translate(0.112, 0.565, 0.17), painted(new THREE.BoxGeometry(0.012, 0.075, 0.2), BLUE).translate(-0.112, 0.565, 0.17),
    painted(new THREE.BoxGeometry(0.014, 0.03, 0.15), 0xeef1f4).translate(0.1135, 0.567, 0.17), painted(new THREE.BoxGeometry(0.014, 0.03, 0.15), 0xeef1f4).translate(-0.1135, 0.567, 0.17), painted(new THREE.TorusGeometry(0.02, 0.005, 5, 12).translate(0, 0.71, 0.09), 0xc9ced3)] : [])
  ]);
  body.add(trunk);
  // the neck and the head on it
  const neck = new THREE.Group(); neck.position.set(0, 0.61, 0.34); body.add(neck);
  neck.add(mesh([hide([[-0.03, 0, 0.075, 0.1], [0.08, 0.005, 0.068, 0.085], [0.2, 0.01, 0.06, 0.07]], back(SADDLE, COAT, PALE))]));
  const head = new THREE.Group(); head.position.set(0, 0.02, 0.21); neck.add(head);
  head.add(mesh([
    hide([[-0.05, 0.005, 0.05, 0.055], [0.0, 0.015, 0.068, 0.07], [0.05, 0.012, 0.064, 0.064], [0.09, -0.005, 0.045, 0.045], [0.14, -0.016, 0.033, 0.034], [0.2, -0.02, 0.027, 0.028], [0.225, -0.018, 0.016, 0.018]], (i, a) => (i > 2 ? (Math.sin(a) > -0.3 ? BLACK : 0x3a2a1c) : Math.sin(a) > 0.2 ? 0x5a3a1e : COAT)),
    painted(new THREE.SphereGeometry(0.0135, 8, 6).translate(0, -0.006, 0.225), 0x060606), painted(new THREE.SphereGeometry(0.0095, 8, 6).translate(0.036, 0.034, 0.078), 0x0c0806), painted(new THREE.SphereGeometry(0.0095, 8, 6).translate(-0.036, 0.034, 0.078), 0x0c0806)
  ]));
  const jaw = mesh([painted(new THREE.BoxGeometry(0.036, 0.012, 0.11), 0x2a1c14).translate(0, 0, 0.055), painted(new THREE.BoxGeometry(0.024, 0.006, 0.1), 0xc9605e).translate(0, 0.008, 0.06)]);
  jaw.position.set(0, -0.046, 0.09); head.add(jaw);
  const ears = [1, -1].map((s) => { const e = mesh([painted(new THREE.ConeGeometry(0.034, 0.105, 8, 1).scale(1, 1, 0.35).translate(0, 0.052, 0), SADDLE)]); e.position.set(s * 0.042, 0.062, -0.005); e.rotation.z = -s * 0.16; head.add(e); return { e, s }; });
  // the tail
  const tail = new THREE.Group(); tail.position.set(0, 0.585, -0.42); body.add(tail);
  tail.add(mesh([hide([[-0.2, 0, 0.03, 0.034], [-0.08, 0, 0.032, 0.036], [0, 0, 0.022, 0.024]], back(SADDLE, SADDLE, COAT), 9)]));
  const tip = new THREE.Group(); tip.position.set(0, 0, -0.19); tail.add(tip);
  tip.add(mesh([hide([[-0.21, 0.0, 0.008, 0.009], [-0.12, 0, 0.026, 0.028], [0, 0, 0.03, 0.033]], back(SADDLE, BLACK, COAT), 9)]));
  // the legs: upper, lower, pastern with the paw
  const legs = [[1, 1], [-1, 1], [1, 0], [-1, 0]].map(([s, fore], i) => {
    const A = new THREE.Group(), Bn = new THREE.Group(), C = new THREE.Group(), U = fore ? 0.21 : 0.23, L = fore ? 0.2 : 0.21, F = fore ? 0.1 : 0.14;
    A.position.set(s * 0.082, fore ? 0.5 : 0.52, fore ? 0.23 : -0.29); body.add(A); A.add(Bn); Bn.position.y = -U; Bn.add(C); C.position.y = -L;
    const tube = (r0, r1, len, hex) => painted(new THREE.CylinderGeometry(r0, r1, len, 9).translate(0, -len / 2, 0), hex);
    A.add(mesh([tube(fore ? 0.05 : 0.068, 0.034, U, COAT), painted(new THREE.SphereGeometry(fore ? 0.055 : 0.075, 10, 8), COAT)])); Bn.add(mesh([tube(0.034, 0.022, L, PALE)]));
    C.add(mesh([tube(0.022, 0.02, F, PALE), painted(new THREE.SphereGeometry(0.03, 9, 6).scale(1, 0.7, 1.45).translate(0, -F + 0.004, 0.02), 0x4a3524)]));
    return { A, Bn, C, fore, s, U, L, F, i };
  });
  let phase = 0, wag = 0, stride = 0, lie = 0, breath = 0, headY = 0;
  return {
    group: root, glow,
    /** The ring on the harness (world) */
    ring(out) { return out.set(0, 0.71, 0.09).applyMatrix4(body.matrixWorld); },
    /** Where she stands and how: { x, y, z, yaw, pitch, v (m/s), nose, tail, pull, ears (0..1), down (lying), look (rad: the head to a side) } */
    pose(dt, p) {
      stride += (p.v - stride) * Math.min(1, dt * 8); breath += dt; phase += dt * (stride < 0.2 ? 0 : 4.2 + stride * 2.6); wag += dt * (4 + 11 * p.tail);
      lie += ((p.down ? 1 : 0) - lie) * Math.min(1, dt * 3.5);
      root.position.set(p.x, p.y, p.z); root.rotation.set(p.pitch || 0, p.yaw, 0, 'YXZ');
      const go = Math.min(1, stride / 1.2), amp = go * (0.32 + 0.1 * Math.min(1, stride / 4)), lean = p.pull * 0.05;
      body.position.y = -0.37 * lie + Math.abs(Math.sin(phase)) * 0.018 * go - 0.02 * p.pull; body.rotation.x = lean + 0.012 * Math.sin(breath * 3.4); body.rotation.z = Math.sin(phase) * 0.018 * go;
      // the nose on the ground, or the head up
      const low = p.nose * (1 - lie * 0.7), sniff = p.nose > 0.8 && stride > 0.1 ? Math.sin(breath * 15) * 0.035 : 0;
      headY += ((p.look || 0) - headY) * Math.min(1, dt * 6);
      neck.rotation.x = -0.72 + 1.66 * low + 0.25 * lie; neck.rotation.y = headY * 0.5 + Math.sin(breath * 2.3) * 0.16 * low; head.rotation.x = 0.72 - 0.95 * low + sniff; head.rotation.y = headY * 0.6;
      jaw.rotation.x = 0.1 + 0.16 * (1 - low) + 0.05 * Math.sin(breath * 7);
      for (const { e, s } of ears) { e.rotation.x = -0.15 - 0.55 * low * (1 - p.ears) + 0.12 * p.ears; e.rotation.z = -s * (0.16 + 0.3 * low * (1 - p.ears)); }
      // the tail: hanging when there is nothing, up and wagging fast on his trail
      const up = -0.95 + 1.55 * p.tail; tail.rotation.x = up; tail.rotation.y = Math.sin(wag) * (0.12 + 0.5 * p.tail * (p.tail > 0.6 ? 1 : 0.5)); tip.rotation.x = 0.25 + 0.2 * p.tail; tip.rotation.y = Math.sin(wag - 0.7) * 0.4 * p.tail;
      for (const l of legs) { // (a trot: the diagonal pairs together)
        const q = phase + ((l.i === 0 || l.i === 3) ? 0 : Math.PI), sw = Math.sin(q) * amp, lift = Math.max(0, Math.cos(q)) * go, fold = lie;
        const base = l.fore ? 0.06 : -0.3, knee = l.fore ? -0.12 : 0.62, foot = l.fore ? 0.06 : -0.34;
        l.A.rotation.x = -sw + base - fold * (l.fore ? 1.1 : 0.9) + (l.fore ? -lean : -lean); l.Bn.rotation.x = knee + (l.fore ? -0.75 : 0.5) * lift * 0.8 + fold * (l.fore ? -0.45 : 1.45); l.C.rotation.x = foot + (l.fore ? 0.4 : -0.35) * lift + fold * (l.fore ? 1.45 : -0.75);
        l.A.rotation.z = -l.s * 0.03 + l.s * fold * 0.12;
      }
      root.updateMatrixWorld(true);
    }
  };
}
