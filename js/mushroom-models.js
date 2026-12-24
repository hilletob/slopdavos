import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// js/mushroom-models.js
// The mushrooms of the Dischma forest (js/missions-mushrooms.js), built in code in their real size, y up, the foot at the origin:
//   mushroomGeometry(kind, { old, worms, half, size, low })   one mushroom with its colours, low: for the many between the trees; half: 1 or -1, cut through, the flesh to +z or -z
// What tells a good one from its double is modelled, not written on it: the pores, ridges or gills, the net and the ring on the
// stem, the milk in the cut, the worms' holes.

const C = new THREE.Color(), D = new THREE.Color();
const mix = (a, b, k) => C.setHex(a).lerp(D.setHex(b), Math.max(0, Math.min(1, k)));
const noise = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
/** A turned body: rows [radius, y], colour(row 0..1, segment, row index) as a Color, relief(row, segment) in m on the radius, lift(row, angle) in m */
function turned(rows, seg, colour, { half = 0, relief = null, lift = null, bend = 0 } = {}) {
  const pos = [], col = [], idx = [], from = half ? (half > 0 ? 0 : Math.PI) : 0, span = half ? Math.PI : Math.PI * 2, n = rows.length;
  rows.forEach(([r, y], i) => {
    for (let k = 0; k <= seg; k++) {
      const a = from + (span * k) / seg, q = Math.max(0, r + (relief ? relief(i / (n - 1), k) : 0)), c = colour(i / (n - 1), k, i);
      pos.push(Math.cos(a) * q + bend * y * y * 6, y + (lift ? lift(i / (n - 1), a) : 0), Math.sin(a) * q); col.push(c.r, c.g, c.b);
    }
    if (i) for (let k = 0; k < seg; k++) { const a = (i - 1) * (seg + 1) + k, b = i * (seg + 1) + k; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const flat = g.toNonIndexed(); g.dispose(); return flat;
}
/** The cut face: a flat sheet between the outline [half width, y] rows, at z = 0; colour(across -1..1, row 0..1) */
function face(rows, colour, back, bend = 0) {
  const pos = [], col = [], nor = [], idx = [], N = 14, turn = (rows.at(-1)[1] < rows[0][1]) !== !!back; // (wound the way its normals look: a face seen from its back would be lit from below)
  rows.forEach(([r, y], i) => {
    for (let k = 0; k <= N; k++) { const u = (k / N) * 2 - 1, c = colour(u, i / (rows.length - 1), k, i); pos.push(u * r + bend * y * y * 6, y, 0); nor.push(0, 0.78, back ? 0.62 : -0.62); /* (a little upwards: the flesh catches the light from above) */ col.push(c.r, c.g, c.b); }
    if (i) for (let k = 0; k < N; k++) { const a = (i - 1) * (N + 1) + k, b = i * (N + 1) + k; if (turn) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const flat = g.toNonIndexed(); g.dispose(); return flat;
}

// cap: [radius, y] from the middle of the top to the rim; below: from the rim in to the stem; stem: [radius, y] from there down
const S = {
  porcini: { cap: [[0, 0.128], [0.026, 0.126], [0.05, 0.116], [0.066, 0.1], [0.071, 0.086], [0.067, 0.079]], below: [[0.067, 0.079], [0.05, 0.072], [0.026, 0.074], [0.021, 0.08]], stem: [[0.02, 0.082], [0.021, 0.06], [0.026, 0.035], [0.03, 0.014], [0.026, 0]], top: [0x7a4522, 0x9a6335], rim: 0xe6d6b4, kind: 'pores', pores: [0xf2ecd2, 0xded08f], stemC: [0xe9dcc0, 0xcdb48c], net: [0xfbf6e6, 0.55], flesh: 0xf6f1e2, edge: 0xf0e6cc },
  bitter: { cap: [[0, 0.124], [0.026, 0.122], [0.049, 0.112], [0.064, 0.097], [0.069, 0.083], [0.065, 0.077]], below: [[0.065, 0.077], [0.05, 0.068], [0.026, 0.07], [0.019, 0.078]], stem: [[0.018, 0.08], [0.019, 0.058], [0.023, 0.034], [0.028, 0.014], [0.024, 0]], top: [0x8a5a30, 0xa87a4a], rim: 0xcaa87a, kind: 'pores', pores: [0xeccfc6, 0xd9a59c], stemC: [0xc09a66, 0x9a7446], net: [0x5a3d22, 0.75], flesh: 0xf4ede0, edge: 0xe9c1ba },
  chanterelle: { cap: [[0, 0.05], [0.012, 0.052], [0.026, 0.063], [0.038, 0.071], [0.044, 0.069], [0.042, 0.064]], below: [[0.042, 0.064], [0.03, 0.05], [0.018, 0.034], [0.012, 0.02]], stem: [[0.012, 0.02], [0.01, 0.01], [0.008, 0]], top: [0xf0b21c, 0xf7c93e], rim: 0xf8d25a, kind: 'ridges', pores: [0xf6c544, 0xc98f18], stemC: [0xf3c03a, 0xeed9a0], flesh: 0xfbf3d6, edge: 0xf5cf5c, wavy: 0.008 },
  falseChanterelle: { cap: [[0, 0.05], [0.012, 0.0505], [0.025, 0.056], [0.036, 0.058], [0.04, 0.053], [0.037, 0.049]], below: [[0.037, 0.049], [0.026, 0.042], [0.014, 0.034], [0.0075, 0.026]], stem: [[0.0075, 0.026], [0.0065, 0.012], [0.006, 0]], top: [0xe87a1c, 0xf09a34], rim: 0xf3ac4e, kind: 'gills', pores: [0xf0801e, 0xb9560e], stemC: [0xd86f1c, 0x9a4a14], flesh: 0xf0a04a, edge: 0xe88026, wavy: 0.003, gills: 64 },
  saffron: { cap: [[0, 0.05], [0.014, 0.051], [0.03, 0.056], [0.044, 0.057], [0.05, 0.051], [0.047, 0.046]], below: [[0.047, 0.046], [0.034, 0.041], [0.02, 0.037], [0.012, 0.034]], stem: [[0.012, 0.035], [0.011, 0.018], [0.01, 0]], top: [0xe0792c, 0xf0a058], rim: 0xe8904a, kind: 'gills', pores: [0xf09a4c, 0xd1702a], stemC: [0xe8964e, 0xd77a34], flesh: 0xf7dcb8, edge: 0xf0701c, rings: 0xc9601c, green: 0x5f8f5c, milk: 0xf5641a, gills: 48 },
  woolly: { cap: [[0, 0.049], [0.014, 0.05], [0.03, 0.055], [0.044, 0.055], [0.049, 0.048], [0.044, 0.041]], below: [[0.044, 0.041], [0.033, 0.039], [0.02, 0.036], [0.011, 0.033]], stem: [[0.011, 0.034], [0.0105, 0.018], [0.0095, 0]], top: [0xdf9c86, 0xeebfae], rim: 0xf6e4da, kind: 'gills', pores: [0xf4dfd2, 0xd8b3a2], stemC: [0xecc8b8, 0xddb09c], flesh: 0xfaf0e8, edge: 0xf0dccf, rings: 0xc67c68, milk: 0xffffff, wool: 0xf8ece4, gills: 48 },
  gypsy: { cap: [[0, 0.108], [0.018, 0.106], [0.036, 0.098], [0.05, 0.086], [0.055, 0.076], [0.052, 0.072]], below: [[0.052, 0.072], [0.036, 0.074], [0.018, 0.08], [0.01, 0.084]], stem: [[0.01, 0.086], [0.0105, 0.055], [0.0115, 0.025], [0.013, 0]], top: [0xd9b77a, 0xc79c58], rim: 0xe0c48e, kind: 'gills', pores: [0xb78a58, 0x8a6238], stemC: [0xf0e6d0, 0xe2d2b0], flesh: 0xf6eedc, edge: 0xe8d6b0, frost: 0xf4eee2, ring: 0xfbf7ec, gills: 40 },
  webcap: { cap: [[0, 0.106], [0.008, 0.1], [0.018, 0.09], [0.036, 0.081], [0.047, 0.072], [0.045, 0.068]], below: [[0.045, 0.068], [0.032, 0.07], [0.016, 0.076], [0.009, 0.082]], stem: [[0.009, 0.084], [0.0095, 0.055], [0.0115, 0.026], [0.0135, 0]], top: [0xa8501c, 0xb9642a], rim: 0xb96a30, kind: 'gills', pores: [0xb4581e, 0x7e3a10], stemC: [0xc27a3c, 0xa9602a], flesh: 0xe2b266, edge: 0xcd8a3c, bands: 0xe8c24a, gills: 24 },
  flyAgaric: { cap: [[0, 0.13], [0.024, 0.128], [0.046, 0.118], [0.062, 0.102], [0.066, 0.09], [0.063, 0.086]], below: [[0.063, 0.086], [0.044, 0.088], [0.022, 0.094], [0.012, 0.098]], stem: [[0.012, 0.1], [0.013, 0.06], [0.016, 0.028], [0.024, 0.012], [0.02, 0]], top: [0xc41f16, 0xd63a22], rim: 0xe8c9b0, kind: 'gills', pores: [0xfaf6ea, 0xe0d8c4], stemC: [0xf7f3e8, 0xece4d0], flesh: 0xfbf8f0, edge: 0xf2c24a, ring: 0xfaf6ea, flakes: 0xfaf5e8, gills: 44 }
};

export function mushroomGeometry(kind, { old = false, worms = false, half = 0, size = 1, low = false } = {}) {
  const M = S[kind], parts = [], SEG = low ? 14 : half ? 24 : 40, fine = low ? 24 : (M.kind === 'gills' ? M.gills : M.kind === 'ridges' ? 34 : 60) * 2, bend = 0.02 * (kind.length % 3 - 1), droop = old ? 1 : 0;
  const cap = M.cap.map(([r, y], i) => [r * (1 + 0.12 * droop), y - droop * 0.004 * i]), below = M.below.map(([r, y], i) => [r * (i < 2 ? 1 + 0.12 * droop : 1), y - droop * (i < 2 ? 0.018 : 0.006)]);
  // (more rows than the outline has corners: the colours need them)
  const finer = (rows, k) => { const out = []; for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < k; j++) out.push([rows[i][0] + ((rows[i + 1][0] - rows[i][0]) * j) / k, rows[i][1] + ((rows[i + 1][1] - rows[i][1]) * j) / k]); out.push(rows.at(-1)); return out; };
  const wave = M.wavy ? (_k, a) => 0 * a : null, top = finer(cap, low ? 2 : 4), sub = finer(below, low ? 1 : 4), stem = finer(M.stem, low ? 2 : 5), foot = [...stem, [0, stem.at(-1)[1] - 0.001]];
  const lift = M.wavy ? (k, a) => M.wavy * k ** 3 * Math.sin(a * 5 + 1) * (1 + 0.4 * Math.sin(a * 2)) : wave, liftBelow = M.wavy ? (k, a) => M.wavy * (1 - k) ** 2 * Math.sin(a * 5 + 1) * (1 + 0.4 * Math.sin(a * 2)) : null;
  parts.push(turned(top, SEG, (k, j, i) => {
    const n = noise(i, j % SEG); mix(M.top[0], M.top[1], 0.25 + 0.5 * k + 0.25 * n); if (old) C.multiplyScalar(0.82);
    if (k > 0.86) C.lerp(D.setHex(M.rim), (k - 0.86) * 5);
    if (M.rings) C.lerp(D.setHex(M.rings), 0.55 * Math.max(0, Math.sin(k * 26)) * (k > 0.1 ? 1 : 0));
    if (M.green && n > 0.9) C.lerp(D.setHex(M.green), 0.6);
    if (M.frost) C.lerp(D.setHex(M.frost), Math.max(0, 0.75 - k * 1.5) * (0.6 + 0.4 * n));
    if (M.wool && k > 0.74) C.lerp(D.setHex(M.wool), 0.8 * (k - 0.74) * 4);
    if (M.flakes && noise(Math.floor(i / 2), Math.floor((j % SEG) / 2)) > 0.77 && k > 0.06 && k < 0.9) C.setHex(M.flakes);
    return C;
  }, { half, lift, bend, relief: M.flakes ? null : (k, j) => (k > 0.3 ? 0.0008 * (noise(j % SEG, 3) - 0.5) : 0) }));
  parts.push(turned(sub, half ? fine / 2 : fine, (k, j, i) => {
    if (M.kind === 'pores') { const n = noise(i * 3, j % fine); mix(M.pores[0], M.pores[1], n > 0.6 ? 0.85 : 0.15 * n); if (old) C.lerp(D.setHex(0x7d8a3c), 0.55); } else { mix(M.pores[0], M.pores[1], j % 2 ? 0.95 : 0.05); if (M.green && noise(i, Math.floor(j / 7)) > 0.86) C.lerp(D.setHex(M.green), 0.6); if (old) C.multiplyScalar(0.72); }
    return C;
  }, { half, lift: liftBelow, bend, relief: M.kind === 'pores' ? null : (_k, j) => (j % 2 ? -0.0004 : 0.0002) }));
  parts.push(turned(foot, SEG, (k, j, i) => {
    mix(M.stemC[0], M.stemC[1], 0.7 * k + 0.3 * noise(i, j % SEG)); if (old) C.multiplyScalar(0.85);
    if (M.net && k < 0.72 && ((i + (j % SEG)) % 4 === 0 || (i - (j % SEG) + 400) % 4 === 0)) C.lerp(D.setHex(M.net[0]), M.net[1] * (1 - k));
    if (M.bands && Math.sin(k * 24 + 0.5 * Math.sin(j)) > 0.55 && k > 0.2) C.setHex(M.bands);
    if (k > 0.94) C.lerp(D.setHex(0x4a3524), 0.6);
    return C;
  }, { half, bend }));
  if (M.ring) { const y = M.stem[0][1] - 0.03, r = 0.012; parts.push(turned([[r, y + 0.005], [r + 0.006, y + 0.002], [r + 0.011, y - 0.006], [r + 0.0095, y - 0.007], [r, y + 0.001]], half ? 14 : 24, () => C.setHex(M.ring), { half, bend })); }
  if (half) {
    // the flesh: the cap over the pores, the stem below, worm holes and milk where they belong
    const flesh = (u, k, j, i) => { const e = Math.abs(u); C.setHex(M.flesh); if (e > 0.82) C.lerp(D.setHex(M.edge), (e - 0.82) * 5); if (old) C.lerp(D.setHex(0x9a8b62), 0.45); if (worms && noise(j, i) > 0.9 && e < 0.9) C.setHex(0x3a2a1a); return C; };
    const rows = finer([[0.0005, cap[0][1]], ...cap.slice(1)], 3).concat(finer(below, 3)).sort((a, b) => b[1] - a[1]).filter((r, i, all) => !i || all[i - 1][1] - r[1] > 1e-5), hull = rows.map(([, y]) => [Math.max(...rows.filter((q) => Math.abs(q[1] - y) < 0.0045).map((q) => q[0])), y]);
    const g1 = face(hull, flesh, half < 0, bend), g2 = face(stem, flesh, half < 0, bend);
    parts.push(g1.translate(0, 0, half < 0 ? 0.0004 : -0.0004), g2.translate(0, 0, half < 0 ? 0.0006 : -0.0006));
    if (M.milk) for (let i = 0; i < 9; i++) { const d = new THREE.SphereGeometry(0.0022 + 0.0016 * noise(i, 2), 8, 6).toNonIndexed(), r = 0.036 * (i / 4 - 1), y = below[1][1] + 0.004 + 0.003 * noise(i, 7); d.translate(r, y, half < 0 ? 0.0012 : -0.0012); d.deleteAttribute('uv'); C.setHex(M.milk); d.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: d.attributes.position.count }, () => [C.r, C.g, C.b]).flat(), 3)); parts.push(d); }
  }
  const g = mergeGeometries(parts); for (const p of parts) p.dispose();
  return g.scale(size, size, size);
}
export const MUSHROOM_KINDS = Object.keys(S);
