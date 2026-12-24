import * as THREE from 'three/webgpu';
import { painted } from './missions-props.js';
import { QUALITY } from './quality.js';
import { ball, joint, kit, loft, toward } from './wild-animals.js';

// js/squirrel.js
// The animals of the Eichhörnliplatz (js/missions-squirrel.js), built in code, life size, +z ahead, the origin on the ground:
//   createSquirrel(coat)     'red' | 'brown' | 'dark' | 'black': running in arcs, sitting up with a nut, head first down a trunk
//   createNutcracker()       the nutcracker: brown with white drops, the white under its tail
// Each is { group, pose(dt, state) }.

export const COATS = { red: [0x9c4a26, 0x7d3719, 0xa6532b], brown: [0x6e4326, 0x553119, 0x82522f], dark: [0x3f2a1e, 0x2e1e16, 0x503626], black: [0x2d2623, 0x1f1a18, 0x3b302b] };

// --- The squirrel: one skin over a small skeleton -------------------------------------------------------------------------
// The body is one surface: tapered limbs blended into each other (a distance field, meshed once), the tail grown out of the rump,
// hairs standing off both, so that no part has an edge of its own and the outline is soft. pose() bends the joints and the skin
// follows them.
const HIP = [0, 0.055, -0.05], CHEST = [0, 0.068, 0.02], HEAD = [0, 0.083, 0.088], TAIL_AT = [0, 0.064, -0.088], TAILS = 8, TAIL_L = 0.026;
// [from, radius, to, radius, joint]: the blended limbs
const side = (s) => [
  [[s * 0.017, 0.057, -0.052], 0.0235, [s * 0.0265, 0.034, -0.024], 0.0125, s > 0 ? 3 : 4], // the haunch, down to the knee
  [[s * 0.0265, 0.032, -0.024], 0.0105, [s * 0.026, 0.0115, -0.052], 0.0062, s > 0 ? 3 : 4],
  [[s * 0.026, 0.0085, -0.05], 0.0062, [s * 0.0285, 0.0052, -0.008], 0.0052, s > 0 ? 5 : 6], // the long hind foot
  [[s * 0.0135, 0.058, 0.055], 0.0135, [s * 0.0165, 0.032, 0.048], 0.0078, s > 0 ? 7 : 8], // the foreleg
  [[s * 0.0165, 0.032, 0.048], 0.0074, [s * 0.0155, 0.0095, 0.062], 0.0048, s > 0 ? 7 : 8], [[s * 0.0155, 0.007, 0.063], 0.0049, [s * 0.016, 0.0045, 0.073], 0.0036, s > 0 ? 7 : 8],
  [[s * 0.0095, 0.088, 0.101], 0.0128, [s * 0.0045, 0.0825, 0.12], 0.0076, 2] // the cheek
];
const LIMBS = [
  [[0, 0.056, -0.074], 0.0255, [0, 0.062, -0.03], 0.034, 0], [[0, 0.062, -0.03], 0.034, [0, 0.066, 0.02], 0.029, 0], [[0, 0.066, 0.02], 0.029, [0, 0.07, 0.054], 0.0238, 1],
  [[0, 0.071, 0.056], 0.0215, [0, 0.086, 0.086], 0.0172, 1], [[0, 0.0945, 0.096], 0.0205, [0, 0.089, 0.113], 0.0155, 2], [[0, 0.0875, 0.113], 0.0135, [0, 0.0815, 0.1325], 0.0056, 2], [[0, 0.064, -0.088], 0.0135, [0, 0.058, -0.066], 0.021, 0],
  ...side(1), ...side(-1)
];
const JOINTS = [HIP, CHEST, HEAD, [0.022, 0.056, -0.05], [-0.022, 0.056, -0.05], [0.026, 0.011, -0.05], [-0.026, 0.011, -0.05], [0.0135, 0.058, 0.055], [-0.0135, 0.058, 0.055], ...Array.from({ length: TAILS }, (_, i) => [0, TAIL_AT[1], TAIL_AT[2] - i * TAIL_L])];
const PARENT = [-1, 0, 1, -1, -1, 3, 4, 1, 1, 0, ...Array.from({ length: TAILS - 1 }, (_, i) => 9 + i)];

/** The distance to a tapered limb, and how far along it */
function limbAt(l, x, y, z) {
  const [a, ra, b, rb] = l, dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)));
  return Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k, z - a[2] - dz * k) - ra - (rb - ra) * k;
}
const BLEND = 0.0085;
function field(x, y, z) {
  let d = 1;
  for (const l of LIMBS) { const e = limbAt(l, x, y, z), h = Math.max(0, Math.min(1, 0.5 + (0.5 * (d - e)) / BLEND)); d = d + (e - d) * h - BLEND * h * (1 - h); }
  return d;
}
const wob = (x, y, z) => Math.sin(x * 310 + y * 170) * Math.sin(z * 260 - y * 210 + 1) * 0.5 + Math.sin(x * 730 - z * 610) * Math.sin(y * 690 + z * 340) * 0.3;
const rnd = (n) => { const v = Math.sin(n * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };

let _skin = null;
/** The skin in its rest pose: { pos, nor, index, tone (what of the coat, how light), bone, weight }: made once */
function buildSkin(cell, hairs) {
  if (_skin) return _skin;
  const pos = [], nor = [], idx = [], tone = [], bone = [], weight = [], at = new Map(), lo = [-0.054, -0.004, -0.108], n = [0.108, 0.13, 0.262].map((v) => Math.ceil(v / cell)), F = new Float32Array((n[0] + 1) * (n[1] + 1) * (n[2] + 1));
  const id = (i, j, k) => (k * (n[1] + 1) + j) * (n[0] + 1) + i, P = (i, a) => lo[a] + i * cell;
  for (let k = 0; k <= n[2]; k++) for (let j = 0; j <= n[1]; j++) for (let i = 0; i <= n[0]; i++) F[id(i, j, k)] = field(P(i, 0), P(j, 1), P(k, 2));
  const vertex = (a, b) => { // (where the surface crosses the edge between two corners of the lattice)
    const A = id(...a), B = id(...b), key = A < B ? A * 1e7 + B : B * 1e7 + A; if (at.has(key)) return at.get(key);
    const t = F[A] / (F[A] - F[B]), x = P(a[0] + (b[0] - a[0]) * t, 0), y = P(a[1] + (b[1] - a[1]) * t, 1), z = P(a[2] + (b[2] - a[2]) * t, 2), i = pos.length / 3; add(x, y, z); at.set(key, i); return i;
  };
  const add = (x, y, z) => {
    const e = 0.0012, gx = field(x + e, y, z) - field(x - e, y, z), gy = field(x, y + e, z) - field(x, y - e, z), gz = field(x, y, z + e) - field(x, y, z - e), g = Math.hypot(gx, gy, gz) || 1, off = 0.0007 * wob(x, y, z);
    pos.push(x + (gx / g) * off, y + (gy / g) * off, z + (gz / g) * off); nor.push(gx / g, gy / g, gz / g); bindTo(x, y, z); tint(x, y, z, gy / g);
  };
  // white under the chin, on the breast and the belly, the back darker, the feet and the ears' coat in between
  const tint = (x, y, z, up) => { const low = Math.max(0, Math.min(1, (-up - 0.12) * 2.6)), mid = Math.max(0, 1 - Math.abs(x) / 0.021), breast = z > 0.02 && z < 0.128 && y > 0.03 ? Math.max(0, Math.min(1, (0.25 - up) * 1.5)) * Math.max(0, 1 - Math.abs(x) / 0.015) : 0, white = y < 0.026 && Math.abs(x) > 0.01 ? 0 : Math.min(1, Math.max(low * mid * 1.6, breast)); tone.push(white, Math.max(-1, Math.min(1, up * 0.8 + 0.55 * wob(x * 1.7, y * 1.7, z * 1.7)))); };
  const bindTo = (x, y, z) => {
    const w = new Map(); for (const l of LIMBS) { const d = Math.max(0.0004, limbAt(l, x, y, z) + 0.004), q = 1 / d ** 3; w.set(l[4], Math.max(w.get(l[4]) || 0, q)); }
    const top = [...w].sort((a, b) => b[1] - a[1]).slice(0, 3), sum = top.reduce((s, q) => s + q[1], 0); for (let i = 0; i < 3; i++) { bone.push(top[i]?.[0] ?? 0); weight.push((top[i]?.[1] ?? 0) / sum); }
  };
  // (each cell in six tetrahedra)
  const T = [[0, 5, 1, 6], [0, 1, 2, 6], [0, 2, 3, 6], [0, 3, 7, 6], [0, 7, 4, 6], [0, 4, 5, 6]], C = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
  const face = (a, b, c) => { if (a === b || b === c || a === c) return; const q = (v, k) => pos[v * 3 + k], ux = q(b, 0) - q(a, 0), uy = q(b, 1) - q(a, 1), uz = q(b, 2) - q(a, 2), vx = q(c, 0) - q(a, 0), vy = q(c, 1) - q(a, 1), vz = q(c, 2) - q(a, 2); if ((uy * vz - uz * vy) * nor[a * 3] + (uz * vx - ux * vz) * nor[a * 3 + 1] + (ux * vy - uy * vx) * nor[a * 3 + 2] >= 0) idx.push(a, b, c); else idx.push(a, c, b); };
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
    const v = C.map(([a, b, c]) => F[id(i + a, j + b, k + c)]); if (v.every((q) => q > 0) || v.every((q) => q < 0)) continue;
    for (const t of T) { const c = t.map((q) => [i + C[q][0], j + C[q][1], k + C[q][2]]), ins = [], out = []; t.forEach((q, m) => (v[q] < 0 ? ins : out).push(m)); if (ins.length === 1 || out.length === 1) { const [o] = ins.length === 1 ? ins : out, r = ins.length === 1 ? out : ins; face(...r.map((q) => vertex(c[o], c[q]))); } else if (ins.length === 2) { const a = vertex(c[ins[0]], c[out[0]]), b = vertex(c[ins[0]], c[out[1]]), d = vertex(c[ins[1]], c[out[0]]), e = vertex(c[ins[1]], c[out[1]]); face(a, b, d); face(b, e, d); } }
  }
  const skinFaces = idx.length;
  // the tail: slim at the root, widest past its middle, running out to a point, flatter than it is wide
  const width = (k) => 0.0115 + 0.0195 * Math.sin(Math.PI * Math.min(1, k * 0.93 + 0.05)) ** 0.8 * (k > 0.72 ? 1 - ((k - 0.72) / 0.28) ** 1.7 * 0.82 : 1), ROWS = 26, SEG = 16, base = pos.length / 3;
  const tailBone = (k) => { const f = Math.min(TAILS - 1.001, Math.max(0, k * TAILS - 0.5)), i = Math.floor(f); bone.push(9 + i, 9 + i + 1, 0); weight.push(1 - (f - i), f - i, 0); };
  const tailAt = (k, a) => { const r = width(k) * (1 + 0.09 * Math.sin(a * 5 + k * 31) + 0.07 * Math.sin(a * 3 - k * 47)); return [Math.cos(a) * r * 1.04, TAIL_AT[1] + Math.sin(a) * r * 0.74, TAIL_AT[2] + 0.012 - k * (TAILS * TAIL_L + 0.012)]; };
  for (let i = 0; i <= ROWS; i++) for (let j = 0; j <= SEG; j++) { const k = i / ROWS, a = (j / SEG) * Math.PI * 2, [x, y, z] = tailAt(k, a), e = k > 0.97 ? 0 : 1; pos.push(x * e, TAIL_AT[1] + (y - TAIL_AT[1]) * e, z); nor.push(Math.cos(a) * 0.95, Math.sin(a), k > 0.85 ? -0.8 : 0); tone.push(0, 0.3 * Math.sin(a) - 0.25 + 0.5 * wob(x * 2, y * 2, z * 2)); tailBone(k); if (i < ROWS && j < SEG) { const q = base + i * (SEG + 1) + j; idx.push(q, q + 1, q + SEG + 1, q + 1, q + SEG + 2, q + SEG + 1); } }
  // the hairs: thin blades lying back over the skin, longer on the tail; each moves with the spot it grows from
  const hair = (p, m, flow, L, wide, t, from) => { const l = Math.hypot(...flow) || 1, d = flow.map((q) => q / l), s = [d[1] * m[2] - d[2] * m[1], d[2] * m[0] - d[0] * m[2], d[0] * m[1] - d[1] * m[0]], v = pos.length / 3; for (const [a, b] of [[-1, 0], [1, 0], [0, 1]]) { pos.push(p[0] + s[0] * a * wide + d[0] * b * L, p[1] + s[1] * a * wide + d[1] * b * L, p[2] + s[2] * a * wide + d[2] * b * L); nor.push(...m); tone.push(t[0], t[1] + (b ? 0.25 : 0)); from(); } idx.push(v, v + 1, v + 2); };
  for (let i = 0; i < 1050 * hairs; i++) { const k = 0.05 + 0.94 * rnd(i), a = rnd(i + 0.31) * Math.PI * 2, p = tailAt(k, a), m = [Math.cos(a), Math.sin(a), 0]; hair(p, m, [m[0] * 0.62, m[1] * 0.62, -0.8 - 0.4 * rnd(i + 0.7)], (0.009 + 0.017 * rnd(i + 0.5)) * (0.55 + 0.6 * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.08))), 0.0011 + 0.0012 * rnd(i + 0.9), [0, 0.9 * (rnd(i + 0.2) - 0.55)], () => tailBone(k)); }
  const skins = skinFaces / 3; for (let i = 0; i < 1500 * hairs; i++) {
    const f = Math.floor(rnd(i + 0.13) * skins) * 3, v = idx[f], x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], m = [nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]]; if (y < 0.016 || z > 0.118) continue; // (none on the paws and the nose)
    const down = z > 0.08 ? 0 : -0.35; hair([x, y, z], m, [m[0] * 0.35, m[1] * 0.35 + down, m[2] * 0.35 - 0.9], (0.0045 + 0.006 * rnd(i + 0.4)) * (z > 0.08 ? 0.55 : 1), 0.0007 + 0.0006 * rnd(i + 0.6), [tone[v * 2], tone[v * 2 + 1] + 0.5 * (rnd(i + 0.8) - 0.5)], () => { for (let q = 0; q < 3; q++) { bone.push(bone[v * 3 + q]); weight.push(weight[v * 3 + q]); } });
  }
  return (_skin = { pos: new Float32Array(pos), nor: new Float32Array(nor), idx, tone, bone: new Uint8Array(bone), weight: new Float32Array(weight) });
}
/** The ears with their brushes, the eyes, the nose, the whiskers: on the head, in its frame (HEAD the origin) */
function headParts(FUR, BACK) {
  const out = [], up = 0.0215;
  for (const s of [1, -1]) {
    const ear = new THREE.SphereGeometry(0.0062, 9, 8).scale(0.95, 2.05, 0.42).translate(0, 0.009, 0).rotateX(-0.28).rotateZ(-s * 0.3); out.push(painted(ear.translate(s * 0.0108, up, 0.004), FUR), painted(new THREE.SphereGeometry(0.0042, 8, 7).scale(0.9, 1.9, 0.35).translate(0, 0.0085, 0.0021).rotateX(-0.28).rotateZ(-s * 0.3).translate(s * 0.0108, up, 0.004), 0xcf9c84));
    for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.13, L = 0.014 + 0.011 * rnd(i + (s > 0 ? 0 : 20)); out.push(painted(new THREE.ConeGeometry(0.0011, L, 3, 1).translate(0, L / 2, 0).rotateZ(a).rotateX(-0.3 - 0.12 * rnd(i + 5)).rotateZ(-s * 0.3).translate(s * 0.0146, up + 0.0195, -0.0018), BACK)); }
    out.push(ball(0.0052, 0x0b0807, s * 0.0166, 0.0118, 0.0188, 0.62, 1, 1), ball(0.0013, 0xffffff, s * 0.0197, 0.0138, 0.0205), ball(0.0067, 0xdcbf98, s * 0.0153, 0.0116, 0.0186, 0.6, 1, 1)); // (the pale ring round the eye)
    for (let i = 0; i < 4; i++) out.push(painted(new THREE.CylinderGeometry(0.00016, 0.00028, 0.026, 3).translate(0, 0.013, 0).rotateX(0.5 - 0.22 * i).rotateZ(-s * (1.25 + 0.08 * i)).translate(s * 0.004, -0.001 - 0.0012 * i, 0.042), 0x2a211b));
  }
  out.push(ball(0.0032, 0x3a2420, 0, 0.0002, 0.0478, 1.15, 0.8, 0.8));
  return out;
}

export function createSquirrel(coat = 'red') {
  const [FUR, BACK, TAIL] = COATS[coat], S = buildSkin(QUALITY.mobile ? 0.0085 : 0.0062, QUALITY.mobile ? 0.5 : 1), n = S.pos.length / 3, root = new THREE.Group(), geo = new THREE.BufferGeometry(), pos = new Float32Array(S.pos), nor = new Float32Array(S.nor), col = new Float32Array(n * 3), c = new THREE.Color(), dark = new THREE.Color(BACK), light = new THREE.Color(TAIL).lerp(new THREE.Color(0xe8c49a), 0.28), white = new THREE.Color(0xeee6d8);
  root.name = 'Squirrel';
  for (let i = 0; i < n; i++) { const w = S.tone[i * 2], k = S.tone[i * 2 + 1]; c.setHex(FUR); if (k > 0) c.lerp(dark, Math.min(1, k)); else c.lerp(light, Math.min(1, -k * 0.75)); c.lerp(white, Math.min(1, w)); col.set([c.r, c.g, c.b], i * 3); }
  const P = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), N = new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', P); geo.setAttribute('normal', N); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(S.idx);
  const skin = new THREE.Mesh(geo, new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.DoubleSide })); skin.castShadow = true; skin.receiveShadow = true; skin.frustumCulled = false; root.add(skin);
  // the joints: a skeleton of its own, the skin's and the head's places worked out from it
  const J = JOINTS.map((at, i) => { const q = new THREE.Object3D(), p = PARENT[i] < 0 ? [0, 0, 0] : JOINTS[PARENT[i]]; q.position.set(at[0] - p[0], at[1] - p[1], at[2] - p[2]); q.userData.y = q.position.y; return q; }), rig = new THREE.Object3D(); J.forEach((q, i) => (PARENT[i] < 0 ? rig : J[PARENT[i]]).add(q));
  const M = new Float32Array(JOINTS.length * 12), [hip, chest, head, thighL, thighR, footL, footR, armL, armR] = J, tail = J.slice(9), add = kit(1), face = new THREE.Group(); add(headParts(FUR, BACK), face); face.matrixAutoUpdate = false; root.add(face);
  const nut = add([ball(0.0096, 0x9a6230, 0, 0, 0, 1, 1.12, 1)], face, [0, -0.0175, 0.0435]);
  const follow = () => {
    rig.updateMatrixWorld(true); J.forEach((q, i) => { const e = q.matrixWorld.elements, [x, y, z] = JOINTS[i], o = i * 12; for (let r = 0; r < 3; r++) { M[o + r * 4] = e[r]; M[o + r * 4 + 1] = e[4 + r]; M[o + r * 4 + 2] = e[8 + r]; M[o + r * 4 + 3] = e[12 + r] - e[r] * x - e[4 + r] * y - e[8 + r] * z; } });
    const { bone, weight } = S, sp = S.pos, sn = S.nor;
    for (let i = 0; i < n; i++) {
      const v = i * 3, x = sp[v], y = sp[v + 1], z = sp[v + 2], a = sn[v], b = sn[v + 1], d = sn[v + 2]; let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0;
      for (let k = 0; k < 3; k++) { const w = weight[v + k]; if (w < 0.004) continue; const o = bone[v + k] * 12; px += w * (M[o] * x + M[o + 1] * y + M[o + 2] * z + M[o + 3]); py += w * (M[o + 4] * x + M[o + 5] * y + M[o + 6] * z + M[o + 7]); pz += w * (M[o + 8] * x + M[o + 9] * y + M[o + 10] * z + M[o + 11]); nx += w * (M[o] * a + M[o + 1] * b + M[o + 2] * d); ny += w * (M[o + 4] * a + M[o + 5] * b + M[o + 6] * d); nz += w * (M[o + 8] * a + M[o + 9] * b + M[o + 10] * d); }
      const l = Math.hypot(nx, ny, nz) || 1; pos[v] = px; pos[v + 1] = py; pos[v + 2] = pz; nor[v] = nx / l; nor[v + 1] = ny / l; nor[v + 2] = nz / l;
    }
    P.needsUpdate = N.needsUpdate = true; face.matrix.copy(head.matrixWorld); face.matrixWorldNeedsUpdate = true;
  };
  let sit = 0, run = 0, phase = 0, t = Math.random() * 9, flick = 0, nib = 0, frame = Math.floor(Math.random() * 4);
  return {
    group: root,
    /** { sit: 0..1 upright, run: m/s, nut: in its paws, flick: the tail beats, look: rad, still, far: seen from far off (the skin less often) } */
    pose(dt, s) {
      t += dt; sit = toward(sit, s.sit || 0, dt, 9); run = toward(run, s.run > 0.1 ? 1 : 0, dt, 10); phase += dt * (s.run > 0.1 ? 8 + 4 * s.run : 0); flick = toward(flick, s.flick ? 1 : 0, dt, 8); nib = toward(nib, s.nut ? 1 : 0, dt, 9);
      if (s.far && ++frame % 4) return;
      const c1 = Math.cos(phase), up = Math.max(0, Math.sin(phase)), breath = 0.02 * Math.sin(t * 7) * (1 - run);
      rig.position.y = 0.045 * up * run; hip.rotation.x = -0.78 * sit + 0.34 * c1 * run - 0.06; hip.position.y = hip.userData.y - 0.006 * sit; chest.rotation.x = -0.18 * sit - 0.42 * c1 * run + 0.1 * (1 - sit) * (1 - run) + breath;
      head.rotation.x = 0.92 * sit + 0.12 * c1 * run - 0.05 + 0.1 * Math.sin(t * 23) * nib; head.rotation.y = (s.look || 0) * (1 - run) + (s.still ? 0 : 0.32 * Math.sin(t * 0.9) * (1 - run));
      for (const [a, k] of [[armL, 1], [armR, -1]]) { a.rotation.x = (c1 > 0 ? -0.95 : 1.05) * Math.abs(c1) * run - (0.5 + 0.55 * nib) * sit; a.rotation.z = -k * 0.42 * nib * sit; }
      for (const [a, f] of [[thighL, footL], [thighR, footR]]) { const q = (c1 > 0 ? 0.85 : -0.75) * Math.abs(c1) * run; a.rotation.x = q; f.rotation.x = -q * 0.8 + 0.5 * up * run; }
      // straight out behind on the run; when it sits up along the back, the end curled over
      tail.forEach((q, i) => { const rest = i === 0 ? 0.95 : i < 4 ? 0.36 : i < 6 ? 0.05 : -0.3; q.rotation.x = rest * (0.22 + 0.78 * sit) * (1 - 0.8 * run) + (i === 0 ? 0.78 * sit * 0.8 : 0) + 0.13 * run * Math.sin(phase - i * 0.55) + flick * 0.16 * Math.sin(t * 19 - i * 0.7); q.rotation.y = 0.05 * Math.sin(t * 1.3 + i * 0.8); });
      nut.visible = !!s.nut; follow();
    }
  };
}

export function createNutcracker() {
  const add = kit(0.7), root = new THREE.Group(), body = joint(root, 0, 0.09, 0), B = 0x4a3524, D = 0x2a1f18, W = 0xf4f0e6;
  root.name = 'Nutcracker';
  const drops = []; for (let i = 0; i < 44; i++) { const a = i * 2.4, z = -0.06 + 0.14 * ((i * 0.618) % 1), y = Math.sin(a) * 0.043, x = Math.cos(a) * 0.041; if (y < 0.03) drops.push(ball(0.0055, W, x, y, z, 0.7, 0.8, 1.5)); }
  add([loft([[-0.12, 0.0, 0.016, 0.014], [-0.07, 0.0, 0.036, 0.036], [0.0, 0.0, 0.043, 0.045], [0.06, 0.008, 0.036, 0.04], [0.1, 0.03, 0.026, 0.03]], () => B, 12), ball(0.031, D, 0, 0.042, 0.115, 1, 0.95, 1.1), painted(new THREE.ConeGeometry(0.009, 0.055, 7).rotateX(Math.PI / 2 + 0.1).translate(0, 0.04, 0.17), 0x15110e), ...[1, -1].map((s) => ball(0.0045, 0x050404, s * 0.026, 0.05, 0.128)), ...drops], body);
  add([painted(new THREE.BoxGeometry(0.06, 0.006, 0.09).translate(0, 0, -0.15), D), painted(new THREE.BoxGeometry(0.062, 0.0065, 0.02).translate(0, 0, -0.193), W)], body);
  const wings = [1, -1].map((s) => { const a = joint(body, s * 0.03, 0.025, 0.02), b = joint(a, s * 0.12, 0, 0); add([painted(new THREE.SphereGeometry(0.07, 10, 6).scale(0.95, 0.09, 0.85).translate(s * 0.06, 0, -0.02), D)], a); add([painted(new THREE.SphereGeometry(0.08, 10, 6).scale(1.1, 0.07, 0.62).translate(s * 0.07, 0, -0.015), D)], b); return { a, b, s }; });
  let t = 0;
  return { group: root, pose(dt) { t += dt; const f = Math.sin(t * 24); for (const w of wings) { w.a.rotation.z = w.s * (0.15 + 0.75 * f); w.b.rotation.z = w.s * (0.1 + 0.45 * Math.sin(t * 24 - 0.8)); } } };
}
