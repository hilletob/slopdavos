import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { painted } from './missions-props.js';

// js/wild-animals.js
// The animals of the Junkerboden in winter (js/missions-snowshoe.js), built in code, life size, +z ahead, the origin on the ground:
//   createHare()    the mountain hare in its white coat, black only at the tips of the ears: low in its seat, sitting up, bounding
//   createDeer()    a roe doe in the grey winter coat with the white rump: browsing, head up, away in long leaps
//   createGrouse()  a black cock: dark blue, the white under the wing, the lyre of its tail, the red comb; sitting, flying off
// Each is { group, pose(dt, state) }.

export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** A body through sections [z, y, half width, half height]; hex(z's share 0..1, sine of the angle: 1 the back) */
export function loft(rows, hex, seg = 14) {
  const pos = [], idx = [], col = [], c = new THREE.Color(), n = rows.length;
  rows.forEach(([z, y, w, h], i) => {
    for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2; pos.push(Math.cos(a) * w, y + Math.sin(a) * h, z); c.setHex(hex(i / (n - 1), Math.sin(a))); col.push(c.r, c.g, c.b); }
    if (i) for (let k = 0; k < seg; k++) { const a = (i - 1) * (seg + 1) + k, b = i * (seg + 1) + k; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  });
  for (const [i, turn] of [[0, 1], [n - 1, 0]]) { const o = i * (seg + 1); for (let k = 1; k < seg - 1; k++) idx.push(o, turn ? o + k + 1 : o + k, turn ? o + k : o + k + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const flat = g.toNonIndexed(); g.dispose();
  flat.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(flat.attributes.position.count * 2), 2));
  return flat;
}
export const limb = (r0, r1, len, hex, n = 9) => painted(new THREE.CylinderGeometry(r0, r1, len, n).translate(0, -len / 2, 0), hex);
export const ball = (r, hex, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => painted(new THREE.SphereGeometry(r, 12, 9).scale(sx, sy, sz).translate(x, y, z), hex);
export function kit(roughness = 0.92) {
  const mat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness, side: THREE.DoubleSide });
  return (parts, parent, at = null) => { const m = new THREE.Mesh(mergeGeometries(parts), mat); for (const g of parts) g.dispose(); m.castShadow = m.receiveShadow = true; if (at) m.position.set(...at); parent.add(m); return m; };
}
export const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
export const toward = (now, want, dt, rate) => now + (want - now) * (1 - Math.exp(-dt * rate));

export function createHare() {
  const add = kit(), root = new THREE.Group(), body = joint(root, 0, 0, 0), W = 0xf3f4f2, S = 0xdfe3e6, D = 0xc9d0d6;
  root.name = 'MountainHare';
  const coat = (_k, s) => (s > 0.1 ? W : s > -0.5 ? S : D);
  // the trunk: a strong hind part, the back arched
  add([loft([[-0.2, 0.13, 0.025, 0.03], [-0.17, 0.14, 0.075, 0.085], [-0.09, 0.15, 0.092, 0.112], [0.01, 0.145, 0.08, 0.1], [0.1, 0.135, 0.064, 0.082], [0.16, 0.135, 0.04, 0.055]], coat, 16), ball(0.036, W, 0, 0.17, -0.215, 1, 1, 0.9)], body);
  const neck = joint(body, 0, 0.165, 0.135), head = joint(neck, 0, 0.045, 0.035);
  add([loft([[-0.03, -0.045, 0.045, 0.05], [0.02, 0.0, 0.038, 0.045], [0.045, 0.035, 0.03, 0.035]], coat, 10)], neck);
  add([loft([[-0.04, 0.012, 0.026, 0.03], [-0.01, 0.016, 0.038, 0.04], [0.03, 0.008, 0.034, 0.036], [0.062, -0.004, 0.022, 0.024], [0.078, -0.006, 0.01, 0.012]], coat, 12),
    ball(0.0065, 0x2a211c, 0, -0.002, 0.079), ...[1, -1].flatMap((s) => [ball(0.0088, 0x120d0a, s * 0.034, 0.017, 0.022), ball(0.003, 0xffffff, s * 0.0405, 0.021, 0.026)])], head);
  const ears = [1, -1].map((s) => { const e = joint(head, s * 0.017, 0.045, -0.018); add([loft([[-0.004, 0.0, 0.011, 0.006], [-0.004, 0.0, 0.011, 0.006]], () => W, 6), painted(new THREE.SphereGeometry(0.018, 10, 10).scale(0.85, 3.1, 0.42).translate(0, 0.052, 0), W), painted(new THREE.SphereGeometry(0.0125, 8, 8).scale(0.8, 3.2, 0.3).translate(0, 0.05, 0.0052), 0xe4c9c0), painted(new THREE.SphereGeometry(0.0145, 10, 8).scale(0.95, 1.25, 0.6).translate(0, 0.097, 0), 0x15110f)], e); return { e, s }; });
  const fore = [1, -1].map((s) => { const a = joint(body, s * 0.042, 0.115, 0.115); add([limb(0.022, 0.012, 0.085, W), ball(0.014, S, 0, -0.095, 0.01, 1, 0.75, 1.7)], a); return a; });
  const hind = [1, -1].map((s) => { const a = joint(body, s * 0.075, 0.13, -0.09), b = joint(a, 0, -0.07, 0.035); add([ball(0.055, W, 0, -0.012, 0.0, 0.62, 1.15, 1.25)], a); add([ball(0.017, S, 0, -0.038, 0.028, 1, 0.75, 3.6)], b); return { a, b }; });
  let up = 0, run = 0, phase = 0, breath = 0, twitch = 0;
  return {
    group: root,
    /** { up: sitting up (0..1), run: bounding (m/s) } */
    pose(dt, s) {
      breath += dt; up = toward(up, s.run > 0 ? 0.35 : s.up ? 1 : 0, dt, 7); run = toward(run, s.run > 0 ? 1 : 0, dt, 9); phase += dt * (s.run > 0 ? 13 : 0);
      if (Math.random() < dt * 0.35) twitch = 1; twitch = Math.max(0, twitch - dt * 5);
      const hop = Math.max(0, Math.sin(phase)), c = Math.cos(phase);
      body.position.y = -0.035 * (1 - up) * (1 - run) + 0.17 * hop * run + 0.002 * Math.sin(breath * 9); body.rotation.x = -0.55 * up * (1 - run) + (0.32 * c) * run - 0.05;
      body.position.z = 0.02 * up;
      neck.rotation.x = -0.1 + 0.35 * up * (1 - run) + 0.35 * (1 - up) * (1 - run); head.rotation.x = 0.05 + 0.2 * up * (1 - run); head.rotation.y = 0.35 * Math.sin(breath * 0.7) * up * (1 - run);
      for (const { e, s: side } of ears) { e.rotation.x = -1.35 + 1.25 * up * (1 - run) + 0.45 * run + 0.3 * twitch * (side > 0 ? 1 : 0.2); e.rotation.z = -side * (0.1 + 0.12 * up); }
      fore.forEach((a, i) => { a.rotation.x = 0.55 * up * (1 - run) + (c > 0 ? -1.0 : 0.9) * Math.abs(c) * run + 0.05 * i; });
      for (const h of hind) { h.a.rotation.x = 0.55 * up * (1 - run) + (c > 0 ? 1.1 : -0.7) * Math.abs(c) * run; h.b.rotation.x = -0.05 * up + 0.3 * run * c; }
    }
  };
}

export function createDeer() {
  const add = kit(), root = new THREE.Group(), body = joint(root, 0, 0, 0), GREY = 0x6f6258, BACK = 0x5c5048, PALE = 0x9a8c7e, DARK = 0x1a1613;
  root.name = 'RoeDeer';
  const coat = (k, s) => (k < 0.06 ? 0xf0ece4 : s > 0.45 ? BACK : s > -0.6 ? GREY : PALE);
  add([loft([[-0.42, 0.62, 0.06, 0.1], [-0.4, 0.62, 0.115, 0.145], [-0.27, 0.62, 0.14, 0.165], [-0.06, 0.6, 0.145, 0.165], [0.14, 0.59, 0.135, 0.17], [0.28, 0.61, 0.11, 0.155], [0.38, 0.65, 0.065, 0.1]], coat, 18), ball(0.09, 0xf4f1ea, 0, 0.64, -0.365, 1.05, 1.1, 0.75)], body);
  const neck = joint(body, 0, 0.7, 0.31), head = joint(neck, 0, 0.31, 0.07);
  add([loft([[0, 0, 0.075, 0.095], [0.11, 0.0, 0.056, 0.07], [0.22, 0.0, 0.045, 0.054], [0.32, 0.0, 0.04, 0.046]], (_k, s) => (s > 0.2 ? GREY : PALE), 12).rotateX(-Math.PI / 2 + 0.24)], neck);
  add([loft([[-0.06, 0.0, 0.03, 0.035], [-0.02, 0.012, 0.052, 0.055], [0.04, 0.006, 0.048, 0.048], [0.11, -0.012, 0.03, 0.032], [0.17, -0.022, 0.024, 0.025], [0.195, -0.022, 0.015, 0.017]], (k, s) => (k > 0.93 ? DARK : k > 0.72 && s < 0.2 ? 0xe9e4da : s > 0.2 ? BACK : GREY), 12), ball(0.017, 0x0e0b09, 0, -0.018, 0.192, 1.15, 0.8, 0.6), ...[1, -1].map((s) => ball(0.0135, 0x0c0806, s * 0.043, 0.02, 0.03))], head);
  const ears = [1, -1].map((s) => { const e = joint(head, s * 0.04, 0.045, -0.025); add([painted(new THREE.SphereGeometry(0.032, 10, 8).scale(0.95, 2.3, 0.4).translate(0, 0.06, 0), GREY), painted(new THREE.SphereGeometry(0.024, 8, 7).scale(0.85, 2.2, 0.3).translate(0, 0.058, 0.0095), 0xcdbfb0)], e); return { e, s }; });
  const legs = [[1, 1], [-1, 1], [1, 0], [-1, 0]].map(([s, f], i) => {
    const a = joint(body, s * 0.085, f ? 0.55 : 0.58, f ? 0.24 : -0.29), U = f ? 0.24 : 0.27, L = f ? 0.31 : 0.31, b = joint(a, 0, -U, 0);
    add([limb(f ? 0.05 : 0.072, 0.025, U, GREY), ball(f ? 0.058 : 0.085, GREY, 0, -0.02, 0, 0.8, 1.35, 1.1)], a); add([limb(0.021, 0.0125, L - 0.035, PALE), painted(new THREE.CylinderGeometry(0.013, 0.021, 0.04, 8).scale(1, 1, 1.35).translate(0, -L + 0.018, 0.004), DARK)], b);
    return { a, b, s, f, i };
  });
  let up = 1, run = 0, phase = 0, t = 0;
  return {
    group: root,
    /** { up: head high (else browsing), run: m/s } */
    pose(dt, s) {
      t += dt; up = toward(up, s.up || s.run > 0 ? 1 : 0, dt, 4.5); run = toward(run, s.run > 0 ? 1 : 0, dt, 6); phase += dt * (s.run > 0 ? 9.5 : 0);
      const arc = Math.max(0, Math.sin(phase)), c = Math.cos(phase);
      body.position.y = 0.42 * arc * run; body.rotation.x = 0.24 * c * run * -1;
      neck.rotation.x = 1.75 * (1 - up) + 0.28 * up + 0.2 * run + 0.03 * Math.sin(t * 5) * (1 - up); head.rotation.x = -0.55 * (1 - up) - 0.1 * up - 0.15 * run; head.rotation.y = 0.5 * Math.sin(t * 0.6) * up * (1 - run);
      for (const { e, s: side } of ears) { e.rotation.z = -side * (0.95 - 0.35 * up); e.rotation.x = -0.15 - 0.6 * run + 0.18 * Math.max(0, Math.sin(t * 3 + side)) * (1 - run); }
      for (const l of legs) { const q = l.f ? c : -c; l.a.rotation.x = (l.f ? 0.02 : -0.18) + run * (q > 0 ? -1.0 * q : -0.9 * q); l.b.rotation.x = (l.f ? 0 : 0.2) + run * (l.f ? 1.2 : 0.9) * arc * (q > 0 ? 0.9 : 0.25); l.a.rotation.z = l.s * 0.02; }
    }
  };
}

export function createGrouse() {
  const add = kit(0.55), root = new THREE.Group(), body = joint(root, 0, 0.13, 0), INK = 0x15192a, BLACK = 0x0e0f14, WHITE = 0xf2f2ee;
  root.name = 'BlackGrouse';
  add([loft([[-0.17, 0.02, 0.03, 0.03], [-0.1, 0.015, 0.075, 0.075], [0.0, 0.0, 0.092, 0.095], [0.09, 0.012, 0.072, 0.08], [0.15, 0.06, 0.042, 0.05], [0.18, 0.11, 0.03, 0.034]], (_k, s) => (s > 0.3 ? INK : BLACK), 14), painted(new THREE.SphereGeometry(0.036, 12, 9).translate(0, 0.145, 0.195), INK), painted(new THREE.ConeGeometry(0.011, 0.034, 7).rotateX(Math.PI / 2 + 0.25).translate(0, 0.14, 0.238), 0x24211f), ...[1, -1].flatMap((s) => [ball(0.0135, 0xd4261c, s * 0.022, 0.168, 0.2, 0.7, 0.7, 1.2), ball(0.006, 0x050505, s * 0.032, 0.152, 0.21)]), ball(0.05, WHITE, 0, -0.012, -0.155, 0.95, 0.7, 1)], body);
  // the lyre: the outer tail feathers bent outwards
  const feathers = []; for (const s of [1, -1]) for (let i = 0; i < 4; i++) { let x = s * 0.012 * i, z = -0.15, a = 0.08 * i; for (let k = 0; k < 4; k++) { const L = 0.045; feathers.push(painted(new THREE.BoxGeometry(0.03, 0.006, L + 0.012).rotateY(-s * a * -1).translate(x + s * Math.sin(a) * L / 2, 0.03 - 0.004 * i, z - Math.cos(a) * L / 2), BLACK)); x += s * Math.sin(a) * L; z -= Math.cos(a) * L; a += 0.14 * i; } }
  const tail = joint(body, 0, 0, 0); add(feathers, tail);
  const wings = [1, -1].map((s) => { const a = joint(body, s * 0.07, 0.045, 0.03), b = joint(a, s * 0.17, 0, 0); add([painted(new THREE.SphereGeometry(0.1, 12, 7).scale(0.95, 0.1, 0.95).translate(s * 0.085, 0, -0.035), INK), painted(new THREE.BoxGeometry(0.15, 0.006, 0.035).translate(s * 0.095, -0.004, -0.075), WHITE)], a); add([painted(new THREE.SphereGeometry(0.11, 12, 7).scale(1.05, 0.07, 0.72).translate(s * 0.09, 0, -0.03), BLACK), painted(new THREE.BoxGeometry(0.1, 0.005, 0.02).translate(s * 0.05, -0.004, -0.07), WHITE)], b); return { a, b, s }; });
  const feet = joint(body, 0, -0.08, 0.01); add([1, -1].flatMap((s) => [limb(0.013, 0.009, 0.05, 0x3a3632).translate(s * 0.032, 0, 0), painted(new THREE.BoxGeometry(0.03, 0.007, 0.05).translate(s * 0.032, -0.048, 0.012), 0x3a3632)]), feet);
  let fly = 0, t = 0;
  return {
    group: root,
    pose(dt, s) {
      t += dt; fly = toward(fly, s.fly ? 1 : 0, dt, 9);
      const f = Math.sin(t * 34), k = smooth(0, 1, fly);
      for (const w of wings) { w.a.rotation.z = w.s * (k * (0.15 + 0.85 * f) - (1 - k) * 1.35); w.a.rotation.y = w.s * (1 - k) * -0.2; w.b.rotation.z = w.s * (k * (0.1 + 0.5 * Math.sin(t * 34 - 0.9)) - (1 - k) * 0.1); w.b.rotation.y = w.s * (1 - k) * 1.1; }
      tail.rotation.x = -0.25 * (1 - k) + 0.1 * k; feet.visible = fly < 0.6; body.rotation.x = -0.18 * k + 0.05 * Math.sin(t * 1.3) * (1 - k);
    }
  };
}
