import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { QUALITY } from './quality.js';

// js/lift-track.js
// What the mountain railways share (js/bergbahnen.js, js/lift-lines.js, js/jakobshornbahn.js): boxes and any geometry in
// one colour for the shared vehicle material, lettering decals, a path by its length, and the shuttle that runs along it.

// Boxes [w, h, d, x, y, z, colour] merged into one geometry with vertex colours (rotation about x optional: [.., rx])
export function boxes(list) {
  const parts = list.map(([w, h, d, x, y, z, colour, rx = 0, rz = 0]) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    const c = new THREE.Color(colour), n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    return g;
  });
  return mergeGeometries(parts, false);
}
let sharedVehicleMaterial = null; // (one for all: the same shader)
export const vehicleMaterial = () => (sharedVehicleMaterial ||= new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.25 }));
// A fixed bounding sphere round the polylines a moving vehicle set keeps to (its instances stay along them), padded by
// the vehicles' size: frustum culling for the instanced cars and cabins in the view and the shadow cascades
export function linesSphere(lines, pad) {
  const box = new THREE.Box3(), v = new THREE.Vector3();
  for (const line of lines) for (const q of line.pts) box.expandByPoint(v.set(q.x, q.y, q.z));
  return box.expandByScalar(pad).getBoundingSphere(new THREE.Sphere());
}
// Any geometry in one colour (non-indexed, with a colour attribute, like boxes()), translated
export function tinted(g, colour, x = 0, y = 0, z = 0) {
  g = g.index ? g.toNonIndexed() : g;
  g.translate(x, y, z);
  const c = new THREE.Color(colour), n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}
// --- Lettering decals ---------------------------------------------------------------------------------------------------------
// Signwriting (car names, numbers, the lines' names) drawn into a canvas once, on thin quads just off the sides
// (drawn in w x h px whatever the canvas' size: the mobile profile, js/quality.js, makes it half as large)
export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'), s = QUALITY.atlasScale;
  c.width = Math.round(w * s); c.height = Math.round(h * s);
  const ctx = c.getContext('2d');
  ctx.scale(s, s);
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export const decalMaterial = (map) => new THREE.MeshStandardNodeMaterial({ map, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -2 });
// Quads on both sides (x = ±half) from s0 to s1 along z and d0 to d1 up, mapped to the atlas rect [u0, v0, u1, v1] (v up),
// readable from outside on each side; `t` tilts them up the slope like slopedBox
export function sideDecals(half, s0, s1, d0, d1, [u0, v0, u1, v1], t = 0) {
  const pos = [], uvs = [];
  for (const side of [1, -1]) {
    const x = side * half;
    // From outside, the right-hand side of the reader is -z on the +x side and +z on the -x side
    const ua = side > 0 ? u1 : u0, ub = side > 0 ? u0 : u1;
    const P = [[x, d0, s0], [x, d0, s1], [x, d1, s1], [x, d1, s0]], U = [[ua, v0], [ub, v0], [ub, v1], [ua, v1]];
    for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...P[k]); uvs.push(...U[k]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (t) g.rotateX(-t);
  g.computeVertexNormals();
  return g;
}
// The atlas rect of a canvas region [x, y, w, h] (pixels, y down) of a W × H canvas
export const rect = (x, y, w, h, W, H) => [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H];

// A polyline of points { x, y, z } with cumulative length: position and unit direction at distance s
export function polyline(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z));
  return { pts, cum, len: cum[cum.length - 1] };
}
export function at(line, s, out = {}) {
  const { pts, cum } = line;
  s = Math.max(0, Math.min(line.len, s));
  let lo = 1, hi = cum.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < s) lo = m + 1; else hi = m; }
  const a = pts[lo - 1], b = pts[lo], seg = cum[lo] - cum[lo - 1] || 1e-6, t = (s - cum[lo - 1]) / seg;
  out.x = a.x + (b.x - a.x) * t; out.y = a.y + (b.y - a.y) * t; out.z = a.z + (b.z - a.z) * t;
  out.dx = (b.x - a.x) / seg; out.dy = (b.y - a.y) / seg; out.dz = (b.z - a.z) / seg;
  return out;
}

// A shuttle (funicular cars, aerial tramway cabins): s runs 0 → len → 0, with acceleration, a top speed and a dwell at
// each end. Returns { s, v (signed m/s), a } after `dt`.
export function shuttle(len, vmax, accel = 0.6, dwell = 40) {
  const st = { s: Math.random() * len, dir: 1, v: 0, wait: 0, a: 0, len, dwell, vmax };
  st.update = (dt) => {
    if (st.held) return st; // (a mission drives it: js/missions-parsenn.js, FUNICULAR_CONTROLS)
    if (st.wait > 0) { st.wait -= dt; st.v = 0; st.a = 0; return st; }
    const remaining = st.dir > 0 ? len - st.s : st.s;
    const brake = Math.sqrt(2 * accel * Math.max(0, remaining - 0.3));
    const target = Math.min(vmax, brake);
    const speed = Math.abs(st.v), next = speed < target ? Math.min(target, speed + accel * dt) : Math.max(target, speed - accel * 1.5 * dt);
    st.a = (next - speed) / Math.max(dt, 1e-3) * st.dir;
    st.v = next * st.dir;
    st.s += st.v * dt;
    if (remaining < 0.35 && next < 0.3) { st.s = st.dir > 0 ? len : 0; st.dir = -st.dir; st.wait = dwell; st.v = 0; }
    return st;
  };
  return st;
}
