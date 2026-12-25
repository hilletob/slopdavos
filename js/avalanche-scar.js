// js/avalanche-scar.js
// A slab avalanche close by: what it leaves on the slope (js/missions-avalancheur.js, js/missions-heliblast.js) — the wall at
// its crown, the bare bed it ran on, the lumps of the run-out — and the slab itself breaking into blocks that slide off,
// tumble and come to rest in the run-out. The cloud over it is js/missions-fx.js'.
import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { QUALITY } from './quality.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _e = new THREE.Euler(), _c = new THREE.Color();
const _n = new THREE.Vector3(), _tilt = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };

/** What a slab leaves: the wall at its crown, the bed it ran on, narrowing to the run-out with its lumps. `share`: of the
 *  slab gone; the parts show as the avalanche passes them (setDrawRange, stepScar) */
export function buildScar(s, share = 1, { cols: W = 7, lift = 0.55 } = {}) {
  const path = s.path, n = path.length / 2, pos = [], col = [], idx = [], from = share < 0.9 ? 2 : 0; // (a hit too low: it breaks further down)
  const rows = [];
  for (let i = from; i < n; i++) {
    const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1), dx = path[i1 * 2] - path[i0 * 2], dz = path[i1 * 2 + 1] - path[i0 * 2 + 1], l = Math.hypot(dx, dz) || 1;
    rows.push({ x: path[i * 2], z: path[i * 2 + 1], dx: dx / l, dz: dz / l, k: (i - from) / Math.max(1, n - 1 - from) });
  }
  rows.forEach((r, i) => {
    const open = Math.min(1, 0.86 + i * 0.05), half = s.halfW * (share < 0.9 ? 0.62 : 0.96) * open * (1 - 0.42 * r.k);
    for (let j = 0; j < W; j++) {
      const u = (j / (W - 1)) * 2 - 1, rag = (hash(i, j) - 0.5) * (Math.abs(u) > 0.9 ? 5 : 2), a = u * half + rag, back = i === 0 ? -Math.abs(Math.sin(u * 5)) * 2.4 - u * u * -3 : 0;
      const x = r.x - r.dz * a + r.dx * back, z = r.z + r.dx * a + r.dz * back;
      pos.push(x, groundHeight(x, z) + lift, z);
      // (the bed: old hard snow, streaked along the fall line; the run-out: dirty lumps)
      const streak = hash(j * 3 + 1, 7) * 0.12, d = 0.74 - streak - (r.k > 0.62 ? 0.07 * hash(i, j + 40) : 0);
      _c.setRGB(d * 0.86, d * 0.93, d * 1.05); col.push(_c.r, _c.g, _c.b);
    }
  });
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < W - 1; j++) { const a = i * W + j; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
  // the crown wall: a step of a metre and a half, in its own shade
  const wall = pos.length / 3, high = 1.2 + 0.35 * s.size;
  for (let j = 0; j < W; j++) for (const up of [0, 1]) { pos.push(pos[j * 3], pos[j * 3 + 1] - 0.4 + up * high, pos[j * 3 + 2]); const d = up ? 0.6 : 0.36; col.push(d * 0.8, d * 0.9, d * 1.1); }
  const wi = [];
  for (let j = 0; j < W - 1; j++) { const a = wall + j * 2; wi.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex([...wi, ...idx]);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  m.name = 'AvalancheScar'; m.receiveShadow = true;
  // the lumps of the run-out
  const count = Math.round((QUALITY.mobile ? 24 : 60) * (0.5 + s.size * 0.35) * (share < 0.9 ? 0.6 : 1)), lumps = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardNodeMaterial({ color: 0xc9d4e0, roughness: 0.95, flatShading: true }), count);
  for (let i = 0; i < count; i++) {
    const r = rows[Math.min(rows.length - 1, Math.floor(rows.length * (0.62 + 0.38 * hash(i, 3))))], a = (hash(i, 9) - 0.5) * s.halfW * 1.1, size = 0.5 + hash(i, 5) ** 3 * 2.6, x = r.x - r.dz * a + (hash(i, 6) - 0.5) * 9, z = r.z + r.dx * a + (hash(i, 8) - 0.5) * 9;
    lumps.setMatrixAt(i, _m.compose(_p.set(x, groundHeight(x, z) + size * 0.25, z), _q.setFromEuler(_e.set(hash(i, 1) * 6, hash(i, 2) * 6, 0)), _s.set(size, size * 0.7, size * 1.1)));
  }
  _s.set(1, 1, 1);
  g.setDrawRange(0, 0); lumps.count = 0; lumps.castShadow = !QUALITY.mobile; lumps.frustumCulled = false;
  return { mesh: m, lumps, count, wall: wi.length, rows: rows.length - 1, row: (W - 1) * 6, t: 0 };
}

/** Every frame: it runs at some 30 m/s: the bed shows behind the front, the lumps once it stands */
export function stepScar(s, dt) {
  s.t += dt;
  const n = clamp(Math.floor((s.t * 30) / 10), 0, s.rows);
  s.mesh.geometry.setDrawRange(0, s.t < 0.15 ? 0 : s.wall + n * s.row);
  s.lumps.count = Math.round(s.count * clamp((s.t - 9) / 5, 0, 1));
}
export function disposeScar(s) {
  for (const o of [s.mesh, s.lumps]) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); }
  s.lumps.dispose();
}

// --- The slab in blocks -------------------------------------------------------------------------------------------------
/** The slab `s` ({ path, halfW }) in blocks: plates that lie on the slope side by side, crack apart from the crown's middle
 *  outwards, slide down its way, each at its own pace, tumbling and breaking smaller, and lie in the run-out. `long`: m of slope
 *  the slab covers */
export function buildBlocks(s, { long = 46, rows = QUALITY.mobile ? 5 : 8, cols = QUALITY.mobile ? 8 : 14, thick = 1.1 } = {}) {
  const n = rows * cols, path = s.path, L = (path.length / 2 - 1) * s.step;
  const geo = new THREE.BoxGeometry(1, 1, 1, 2, 1, 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 + (hash(Math.round(p.getX(i) * 4) + 9, Math.round(p.getZ(i) * 4) + Math.round(p.getY(i) * 2) * 7) - 0.5) * 0.34; p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); }
  geo.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardNodeMaterial({ color: 0xdfe7f0, roughness: 1, flatShading: true }), n);
  mesh.name = 'AvalancheBlocks'; mesh.castShadow = !QUALITY.mobile; mesh.receiveShadow = true; mesh.frustumCulled = false;
  const blocks = [], w = (s.halfW * 1.8) / cols, l = long / rows;
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const k = i * cols + j, a = (j - (cols - 1) / 2) * w, s0 = i * l + hash(k, 1) * 1.5, s1 = L * (0.55 + 0.43 * hash(k, 2) * (1 - 0.35 * Math.abs(a) / s.halfW));
    blocks.push({ a, s0, s1, a1: a * (0.45 + 0.3 * hash(k, 3)) + (hash(k, 4) - 0.5) * 10, wait: 0.15 + Math.abs(a) / 70 + i * 0.03 + hash(k, 5) * 0.35, T: Math.max(3, (s1 - s0) / (17 + 8 * hash(k, 6))), w: w * (0.86 + 0.4 * hash(k, 10)), l: l * (0.8 + 0.5 * hash(k, 11)), yaw: (hash(k, 12) - 0.5) * 0.5, spin: (hash(k, 7) - 0.5) * 9, roll: 2 + hash(k, 8) * 5, small: 0.24 + 0.3 * hash(k, 9) ** 2 });
  }
  const b = { mesh, blocks, path, step: s.step, thick, t: 0, still: false };
  stepBlocks(b, 0);
  return b;
}
export function stepBlocks(b, dt) {
  if (b.still) return;
  b.t += dt;
  let moving = false;
  const last = b.path.length / 2 - 2;
  b.blocks.forEach((o, i) => {
    if (b.t < o.wait) { moving = true; b.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); return; } // (not cracked yet)
    const u = clamp((b.t - o.wait) / o.T, 0, 1), go = u * u * (3 - 2 * u) * 0.8 + 0.2 * u * u, s = o.s0 + (o.s1 - o.s0) * go; // (off gently, long to stop)
    if (u < 1) moving = true;
    const k = clamp(Math.floor(s / b.step), 0, last), f = s / b.step - k, ax = b.path[k * 2], az = b.path[k * 2 + 1], dx = b.path[k * 2 + 2] - ax, dz = b.path[k * 2 + 3] - az, d = Math.hypot(dx, dz) || 1;
    const a = o.a + (o.a1 - o.a) * go, x = ax + dx * f - (dz / d) * a, z = az + dz * f + (dx / d) * a;
    // (breaking smaller on the way: a plate at first, a lump at last)
    const broke = clamp((s - o.s0) / 60, 0, 1), keep = 1 - (1 - o.small) * broke, high = b.thick * (1 + 0.5 * broke) * (0.5 + 0.5 * keep) * (1 + o.small * broke);
    const hop = u > 0 && u < 1 ? Math.abs(Math.sin(b.t * o.roll + i)) * 1.3 * broke * (1 - u) : 0, e = 3;
    _n.set(groundHeight(x - e, z) - groundHeight(x + e, z), 2 * e, groundHeight(x, z - e) - groundHeight(x, z + e)).normalize();
    _q.setFromAxisAngle(UP, Math.atan2(dx, dz) + o.yaw); _tilt.setFromUnitVectors(UP, _n);
    const tum = broke * go; // (tumbling as far as it has come)
    _q.premultiply(_tilt).multiply(_tilt.setFromEuler(_e.set(tum * o.roll * 3, tum * o.spin, tum * o.spin * 0.7)));
    b.mesh.setMatrixAt(i, _m.compose(_p.set(x, groundHeight(x, z) + high * 0.42 + hop, z), _q, _s.set(o.w * keep, high, o.l * keep)));
  });
  _s.set(1, 1, 1);
  b.mesh.instanceMatrix.needsUpdate = true;
  b.still = !moving;
}
export function disposeBlocks(b) { b.mesh.removeFromParent(); b.mesh.geometry.dispose(); b.mesh.material.dispose(); b.mesh.dispose(); }
