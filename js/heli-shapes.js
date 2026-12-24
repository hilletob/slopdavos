import * as THREE from 'three/webgpu';

// js/heli-shapes.js
// The helicopters of the WEF's week, as coloured pieces round their own origin (on the ground, the nose along +z): the
// air force's big transport helicopter, a business one and a light one, after pictures of the heliport by the Davosersee.
// js/event-wef-heliport.js stands them on their pads, js/missions-heliport.js flies them.
//   heliParts(kind, { hull, belly, stripe }) → { body: [{ geometry, hex, glow? }], blades: […], tail: […], hub: [x, y, z], tailHub, size }
// `blades` and `tail` turn round the hubs (about y and about x) and lie round the origin.

const ease = (k) => k * k * (3 - 2 * k);
/** A hull through sections [z, half width, y below, y above, how square (2 round … 4)] */
function hull(sections) {
  const at = (z) => {
    let i = 1;
    while (i < sections.length - 1 && sections[i][0] < z) i++;
    const a = sections[i - 1], b = sections[i], k = ease(Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0]))));
    return a.map((v, j) => v + (b[j] - v) * k);
  };
  const point = (z, t, off = 0) => {
    const [, w, y0, y1, e] = at(z), c = Math.cos(t), s = Math.sin(t), p = 2 / e;
    return [Math.sign(c) * Math.abs(c) ** p * (w + off), (y0 + y1) / 2 + Math.sign(s) * Math.abs(s) ** p * ((y1 - y0) / 2 + off), z];
  };
  /** The skin from z0 to z1 over the angles t0 to t1 (0: the left side, a quarter turn: the roof) */
  const patch = (z0, z1, t0, t1, { off = 0, n = 20, m = 6 } = {}) => {
    const pos = [], idx = [];
    for (let i = 0; i <= n; i++) for (let k = 0; k <= m; k++) pos.push(...point(z0 + (z1 - z0) * i / n, t0 + (t1 - t0) * k / m, off));
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i * (m + 1) + k, b = a + m + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  };
  return { at, patch, whole: (n = 30) => patch(sections[0][0], sections[sections.length - 1][0], 0, Math.PI * 2, { n, m: 18 }) };
}
const box = (w, h, d, x, y, z, { rx = 0, ry = 0, rz = 0 } = {}) => new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const rod = (a, b, r) => { const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), L = v.length(); return new THREE.CylinderGeometry(r, r, L, 8).translate(0, L / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.divideScalar(L))).translate(...a); };
const wheel = (x, z, r = 0.34) => new THREE.CylinderGeometry(r, r, 0.24, 14).rotateZ(Math.PI / 2).translate(x, r, z);
/** An upright plate of the outline [z, y] …, t thick, its middle at x */
function plate(outline, t, x = 0) {
  const s = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y)));
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2).rotateY(-Math.PI / 2).translate(x, 0, 0);
}

const GLASS = 0x141b22, DARK = 0x1c1f22, METAL = 0x8d9296, TAU = Math.PI * 2;
const TYPES = {
  // the air force's: 15.5 m of hull, wheels, four blades
  puma: {
    blades: 4, span: 7.8, chord: 0.56, hub: [0, 3.86, 1.1], tailHub: [-0.34, 4.35, -8.55], tailSpan: 1.5, size: { w: 2.6, h: 3.4, front: 7.2, back: -9.1 },
    sections: [[-8.7, 0.14, 2.2, 2.85, 2], [-7, 0.24, 1.75, 2.72, 2], [-3.9, 0.46, 1.1, 2.62, 2.2], [-2.3, 0.98, 0.62, 2.6, 2.8], [-1, 1.08, 0.5, 2.62, 3.4], [4, 1.08, 0.5, 2.62, 3.4], [5.4, 1, 0.52, 2.42, 2.8], [6.5, 0.74, 0.62, 1.78, 2.3], [7.05, 0.38, 0.8, 1.42, 2], [7.2, 0.04, 1, 1.2, 2]],
    engine: [[-2.4, 0.2, 2.4, 2.7, 2.4], [-1.4, 0.72, 2.4, 3.2, 2.6], [1.6, 0.8, 2.4, 3.42, 2.8], [3.2, 0.72, 2.4, 3.1, 2.6], [3.9, 0.3, 2.4, 2.7, 2.4]],
    glass: [[4.75, 6.25, 0.14, 1.15], [5.35, 6.6, 1.15, Math.PI - 1.15]], windows: [[-1.6, -0.9], [-0.5, 0.2], [0.6, 1.3], [1.7, 2.4], [2.8, 3.5]],
    fin: [[-8, 2.5], [-8.75, 4.9], [-9.1, 4.9], [-8.75, 2.45]], stab: [1.7, 0.55, -7.9, 3.1], wheels: true
  },
  // a business helicopter: 13 m, five blades, a smooth nose
  business: {
    blades: 5, span: 6.7, chord: 0.44, hub: [0, 3.5, 0.9], tailHub: [0.32, 3.75, -7.3], tailSpan: 1.25, size: { w: 2.4, h: 3.1, front: 6.2, back: -7.9 },
    sections: [[-7.4, 0.13, 1.95, 2.5, 2], [-5.6, 0.22, 1.6, 2.42, 2], [-3.2, 0.5, 1, 2.4, 2.2], [-1.8, 1.02, 0.5, 2.42, 2.8], [2.8, 1.08, 0.42, 2.42, 3], [4.2, 0.98, 0.44, 2.18, 2.6], [5.4, 0.66, 0.54, 1.5, 2.2], [6.1, 0.22, 0.72, 1.1, 2], [6.2, 0.03, 0.85, 0.95, 2]],
    engine: [[-2.6, 0.16, 2.2, 2.4, 2.4], [-1.4, 0.62, 2.2, 2.95, 2.6], [1.4, 0.7, 2.2, 3.08, 2.6], [2.9, 0.3, 2.2, 2.5, 2.4]],
    glass: [[3.3, 5.3, 0.1, 1.2], [3.9, 5.6, 1.2, Math.PI - 1.2]], windows: [[-1.1, -0.1], [0.2, 1.2], [1.6, 2.7]],
    fin: [[-6.6, 2.3], [-7.35, 4.35], [-7.8, 4.35], [-7.5, 2.2]], stab: [1.55, 0.5, -6.9, 2.55], wheels: true
  },
  // a light one on skids
  light: {
    blades: 4, span: 5.2, chord: 0.32, hub: [0, 3.05, 0.5], tailHub: [0.24, 2.75, -5.9], tailSpan: 0.95, size: { w: 2, h: 2.8, front: 4.2, back: -6.3 },
    sections: [[-6, 0.1, 1.85, 2.2, 2], [-4, 0.17, 1.65, 2.2, 2], [-2.1, 0.42, 1.1, 2.25, 2.2], [-0.9, 0.8, 0.62, 2.3, 2.6], [1.4, 0.86, 0.55, 2.3, 2.6], [2.7, 0.78, 0.56, 1.95, 2.3], [3.7, 0.5, 0.64, 1.35, 2], [4.2, 0.04, 0.85, 1, 2]],
    engine: [[-1.7, 0.16, 2, 2.3, 2.4], [-0.8, 0.48, 2, 2.68, 2.6], [1, 0.52, 2, 2.72, 2.6], [1.8, 0.2, 2, 2.3, 2.4]],
    glass: [[1.55, 3.55, -0.35, 1.2], [2, 3.75, 1.2, Math.PI - 1.2]], windows: [[-0.6, 0.2], [0.45, 1.35]],
    fin: [[-5.3, 2.05], [-5.95, 3.6], [-6.25, 3.6], [-6, 1.5]], stab: [1.1, 0.35, -5.1, 2.05], wheels: false
  }
};
export const heliSize = (kind) => TYPES[kind].size;

export function heliParts(kind, { hull: paint = 0x4b5239, belly = paint, stripe = null, cross = false } = {}) {
  const T = TYPES[kind], H = hull(T.sections), body = [], z0 = T.sections[0][0], z1 = T.sections[T.sections.length - 1][0];
  const add = (geometry, hex, glow = 0) => body.push({ geometry, hex, glow });
  add(H.patch(z0, z1, -0.12, Math.PI + 0.12, { n: 34, m: 12 }), paint); add(H.patch(z0, z1, Math.PI + 0.12, TAU - 0.12, { n: 34, m: 10 }), belly);
  if (stripe !== null) for (const [a, b] of [[-0.16, 0.02], [Math.PI - 0.02, Math.PI + 0.16]]) add(H.patch(z0 + 0.4, z1 - 0.5, a, b, { off: 0.012, n: 34, m: 2 }), stripe);
  add(hull(T.engine).whole(16), paint);
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.17, 0.2, 0.7, 10, 1, true).rotateX(Math.PI / 2 - 0.2).translate(s * T.engine[1][1] * 0.72, T.engine[1][3] - 0.24, T.engine[1][0] - 0.1), DARK);
  for (const [a, b, t0, t1] of T.glass) { add(H.patch(a, b, t0, t1, { off: 0.018, n: 10 }), GLASS); if (t1 < 1.5) add(H.patch(a, b, Math.PI - t1, Math.PI - t0, { off: 0.018, n: 10 }), GLASS); }
  for (const [a, b] of T.windows) { add(H.patch(a, b, 0.2, 0.62, { off: 0.018, n: 3, m: 3 }), GLASS); add(H.patch(a, b, Math.PI - 0.62, Math.PI - 0.2, { off: 0.018, n: 3, m: 3 }), GLASS); }
  add(plate(T.fin, 0.16), paint);
  const [sw, sd, sz, sy] = T.stab; add(box(sw * 2, 0.07, sd, 0, sy, sz), paint);
  if (cross) { const f = T.fin, cz = (f[1][0] + f[2][0]) / 2 + 0.12, cy = f[1][1] - 0.75; add(box(0.19, 0.72, 0.4, 0, cy, cz), 0xc8161d); add(box(0.21, 0.36, 0.1, 0, cy, cz), 0xf4f4f2); add(box(0.21, 0.1, 0.3, 0, cy, cz), 0xf4f4f2); }
  if (T.wheels) {
    const w = T.sections[4][1];
    for (const s of [-1, 1]) { add(box(0.42, 0.5, 2, s * (w + 0.14), 0.85, -0.6), belly); add(rod([s * (w + 0.12), 0.8, -0.8], [s * (w + 0.12), 0.32, -0.8], 0.07), METAL); add(wheel(s * (w + 0.14), -0.8), DARK); add(wheel(s * 0.18, z1 - 2.4, 0.24), DARK); }
    add(rod([0, 0.7, z1 - 2.4], [0, 0.24, z1 - 2.4], 0.06), METAL);
  } else for (const s of [-1, 1]) { add(rod([s * 1, 0.07, -1.6], [s * 1, 0.07, 2.4], 0.05), DARK); add(rod([s * 1, 0.07, 2.4], [s * 1, 0.3, 2.85], 0.05), DARK); for (const z of [-0.7, 1.5]) add(rod([s * 1, 0.07, z], [s * 0.45, 0.7, z], 0.045), DARK); }
  add(new THREE.CylinderGeometry(0.13, 0.2, T.hub[1] - T.engine[2][3] + 0.35, 10).translate(T.hub[0], (T.hub[1] + T.engine[2][3] - 0.35) / 2, T.hub[2]), METAL);
  // the lamps: red on the left, green on the right, a white one at the tail, the red beacon
  add(new THREE.SphereGeometry(0.07, 8, 6).translate(sw, sy, sz), 0xff2a1f, 1.6); add(new THREE.SphereGeometry(0.07, 8, 6).translate(-sw, sy, sz), 0x25e070, 1.6); add(new THREE.SphereGeometry(0.09, 8, 6).translate(0, T.fin[1][1] + 0.05, T.fin[1][0] - 0.15), 0xff2a1f, 1.8);
  // blades: two boxes along each, the outer one hanging a little
  const blades = [{ geometry: new THREE.CylinderGeometry(0.24, 0.3, 0.26, 12), hex: METAL, glow: 0 }], tail = [];
  for (let i = 0; i < T.blades; i++) {
    const a = i / T.blades * TAU + 0.4, half = T.span / 2;
    for (const k of [0, 1]) blades.push({ geometry: new THREE.BoxGeometry(T.chord, 0.05, half).translate(0, 0, half / 2).rotateX(k ? 0.05 : 0.012).translate(0, k ? -half * 0.012 : 0, k * half + 0.1).rotateY(a), hex: k ? 0x2b2e31 : 0x23262a, glow: 0 });
  }
  for (let i = 0; i < 4; i++) tail.push({ geometry: new THREE.BoxGeometry(0.04, T.tailSpan, 0.2).translate(0, T.tailSpan / 2, 0).rotateX(i * Math.PI / 2 + 0.3), hex: 0x2b2e31, glow: 0 });
  return { body, blades, tail, hub: T.hub, tailHub: T.tailHub, size: T.size };
}
export const PAINTS = {
  army: ['puma', { hull: 0x4b5239, belly: 0x444a34, cross: true }], silver: ['business', { hull: 0xe3e6e8, belly: 0xd2d6d9, stripe: 0x15181c }], night: ['business', { hull: 0x1c2b4a, belly: 0x162239, stripe: 0xb8bec4 }],
  green: ['light', { hull: 0x1f3d2e, belly: 0xe4dcc4, stripe: 0xc9a24a }], red: ['light', { hull: 0xb9252b, belly: 0xf0f1f0, stripe: 0xf0f1f0 }], black: ['business', { hull: 0x17191d, belly: 0x101215, stripe: 0x9b8653 }]
};
