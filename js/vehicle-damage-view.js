import * as THREE from 'three/webgpu';
import { QUALITY } from './quality.js';
import { LAMP } from './vehicle-damage.js';

// js/vehicle-damage-view.js
// A damaged vehicle's looks (its record: js/vehicle-damage.js): the dents pushed into a copy of its body, the scratches
// and the broken lamps as one small mesh on it. The body keeps its own material (no shader of its own, for the phones'
// sake): the paint goes by the position, and a dent moves it by two hands' breadth at most. The copy exists only once
// something has hit the vehicle, and goes with the repair.

const MAX_EDGE = QUALITY.mobile ? 0.24 : 0.15; // (m: the triangles in a dent are split down to this)
const smooth = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

// How far dent `o` pushes the point in, m
function push(o, x, y, z) {
  const up = o.ay || 0; // (from below: the helicopter's hard landings)
  const ux = x - o.x, uy = y - o.y, uz = z - o.z, along = ux * o.ax + uy * up + uz * o.az;
  const tx = ux - along * o.ax, ty = uy - along * up, tz = uz - along * o.az, q = (tx * tx + ty * ty * 1.3 + tz * tz) / (o.r * o.r);
  if (q >= 1 || along > 0.95) return 0;
  const k = (1 - q) * (1 - q) * (1 - smooth(0.2, 0.95, along));
  // (crumpled, not pressed: folds a hand wide, sharper the deeper it is)
  const s = o.x * 3.1 + o.z * 1.7;
  const fold = Math.sin(x * 19 + y * 11 + s) * Math.sin(y * 23 - z * 13 + s * 2) + 0.6 * Math.sin(z * 21 + x * 9 - s) * Math.sin(y * 9 + s);
  return o.depth * k * (1 + Math.min(0.62, 0.34 + o.depth * 1.2) * fold * (o.fold ?? 1));
}

/** `geometry` with the dents in: a new geometry with vertices of its own; the instance attributes (paint, lamps) are shared */
export function dentGeometry(geometry, dents, maxEdge = MAX_EDGE) {
  const P = geometry.attributes.position, N = geometry.attributes.normal;
  if (!P?.array.length || !N?.array.length || (geometry.index && !geometry.index.array.length)) return null; // (released: js/gpu-memory.js)
  const own = Object.entries(geometry.attributes).filter(([, a]) => !a.isInstancedBufferAttribute);
  const lists = own.map(([name, a]) => ({ name, a, size: a.itemSize, data: Array.from({ length: a.count * a.itemSize }, (_, i) => a.getComponent((i / a.itemSize) | 0, i % a.itemSize)) }));
  const p = lists.find((l) => l.name === 'position').data, n = lists.find((l) => l.name === 'normal').data;
  let index = geometry.index ? Array.from(geometry.index.array) : Array.from({ length: P.count }, (_, i) => i), count = P.count;

  // The long edges near a dent split in half, again and again: whether one is goes by its two ends alone, so both
  // triangles on it agree and no crack opens
  const near = (a, b) => {
    const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2], dx = p[b * 3] - ax, dy = p[b * 3 + 1] - ay, dz = p[b * 3 + 2] - az, l2 = dx * dx + dy * dy + dz * dz;
    if (l2 < maxEdge * maxEdge) return false;
    for (const o of dents) {
      const k = Math.max(0, Math.min(1, ((o.x - ax) * dx + (o.y - ay) * dy + (o.z - az) * dz) / l2));
      if (Math.hypot(ax + dx * k - o.x, ay + dy * k - o.y, az + dz * k - o.z) < o.r + 0.05) return true;
    }
    return false;
  };
  for (let pass = 0; pass < 5; pass++) {
    const middles = new Map(), next = [];
    let split = false;
    const middle = (a, b) => {
      if (!near(a, b)) return -1;
      const key = a < b ? a * 1048576 + b : b * 1048576 + a;
      let m = middles.get(key);
      if (m === undefined) {
        m = count++;
        for (const l of lists) for (let c = 0; c < l.size; c++) l.data.push((l.data[a * l.size + c] + l.data[b * l.size + c]) / 2);
        const h = Math.hypot(n[m * 3], n[m * 3 + 1], n[m * 3 + 2]) || 1;
        for (let c = 0; c < 3; c++) n[m * 3 + c] /= h;
        middles.set(key, m);
      }
      return m;
    };
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i], b = index[i + 1], c = index[i + 2], ab = middle(a, b), bc = middle(b, c), ca = middle(c, a);
      const cuts = (ab >= 0) + (bc >= 0) + (ca >= 0);
      if (!cuts) { next.push(a, b, c); continue; }
      split = true;
      if (cuts === 3) next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
      else if (cuts === 1) {
        if (ab >= 0) next.push(a, ab, c, ab, b, c); else if (bc >= 0) next.push(a, b, bc, a, bc, c); else next.push(a, b, ca, b, c, ca);
      } else if (ab < 0) next.push(a, b, bc, a, bc, ca, ca, bc, c);
      else if (bc < 0) next.push(b, c, ca, b, ca, ab, ab, ca, a);
      else next.push(c, a, ab, c, ab, bc, bc, ab, b);
    }
    index = next;
    if (!split) break;
  }

  // The dents: every point along the blow; the normals by the slope of what was pushed in
  const E = 0.012;
  for (let i = 0; i < count; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
    let mx = 0, my = 0, mz = 0, nx = n[i * 3], ny = n[i * 3 + 1], nz = n[i * 3 + 2], hit = false;
    const ox = nx, oy = ny, oz = nz;
    for (const o of dents) {
      const h = push(o, x, y, z);
      if (h === 0) continue;
      hit = true;
      mx += o.ax * h; my += (o.ay || 0) * h; mz += o.az * h;
      const f = (ox * o.ax + oy * (o.ay || 0) + oz * o.az) / E;
      nx -= (push(o, x + E, y, z) - h) * f; ny -= (push(o, x, y + E, z) - h) * f; nz -= (push(o, x, y, z + E) - h) * f;
    }
    if (!hit) continue;
    p[i * 3] += mx; p[i * 3 + 1] += my; p[i * 3 + 2] += mz;
    const l = Math.hypot(nx, ny, nz) || 1;
    n[i * 3] = nx / l; n[i * 3 + 1] = ny / l; n[i * 3 + 2] = nz / l;
  }

  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geometry.attributes)) {
    if (a.isInstancedBufferAttribute) { g.setAttribute(name, a); continue; }
    const l = lists.find((q) => q.name === name), b = new THREE.BufferAttribute(new a.array.constructor(l.data.length), a.itemSize, a.normalized);
    if (a.gpuType !== undefined) b.gpuType = a.gpuType;
    for (let i = 0; i < l.data.length; i++) b.setComponent((i / l.size) | 0, i % l.size, l.data[i]);
    g.setAttribute(name, b);
  }
  g.setIndex(new THREE.BufferAttribute(count > 65535 ? new Uint32Array(index) : new Uint16Array(index), 1));
  g.boundingBox = geometry.boundingBox; g.boundingSphere = geometry.boundingSphere;
  return g;
}

// ---- Scratches and broken lamps ------------------------------------------------------------------------------------------
const chance = (seed) => { let s = Math.abs(Math.round(seed * 7919)) % 2147483646 + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

// The body's outside seen along (ax, az) round a place: at(s, t) = the point where the ray at `s` m to its side and at
// height `t` meets it, [x, y, z], or null
function surfaceAlong(geometries, ax, az, cx, cz, reach, facing = 0.45, deep = 0.6) {
  const ex = az, ez = -ax, tris = [];
  for (const g of [geometries].flat()) for (let i = 0, p = g.attributes.position.array, idx = g.index.array; i < idx.length; i += 3) {
    const v = [0, 1, 2].map((k) => { const o = idx[i + k] * 3, x = p[o] - cx, z = p[o + 2] - cz; return [x * ex + z * ez, p[o + 1], x * ax + z * az]; });
    if (v.every((q) => q[0] < -reach) || v.every((q) => q[0] > reach) || v.every((q) => q[2] > deep)) continue;
    const d = (v[1][0] - v[0][0]) * (v[2][1] - v[0][1]) - (v[2][0] - v[0][0]) * (v[1][1] - v[0][1]);
    // (only what faces the blow: on the bonnet a scratch would be drawn out to a streak)
    const e = v[1].map((q, k) => q - v[0][k]), f = v[2].map((q, k) => q - v[0][k]), area = Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], d);
    if (Math.abs(d) > 1e-7 && Math.abs(d) > area * facing) tris.push([v, d]);
  }
  return (s, t) => {
    let best = Infinity;
    for (const [[a, b, c], d] of tris) {
      const v = ((s - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (t - a[1])) / d, w = ((b[0] - a[0]) * (t - a[1]) - (s - a[0]) * (b[1] - a[1])) / d;
      if (v < 0 || w < 0 || v + w > 1) continue;
      const along = a[2] + (b[2] - a[2]) * v + (c[2] - a[2]) * w;
      if (along < best) best = along;
    }
    if (best > deep + 0.1) return null;
    const out = best - 0.006; // (just in front of it)
    return [cx + ex * s + ax * out, t, cz + ez * s + az * out];
  };
}

/** The marks of `damage` on the dented `geometry` (one, or the list of a model's parts): a geometry with colours, or null for none. `body`: { halfL, lamps } */
export function scarGeometry(geometry, damage, body, all = [geometry]) {
  const position = [], normal = [], color = [];
  const face = (a, b, c, ax, az, shade) => {
    if (!a || !b || !c) return;
    for (const q of [a, b, c]) { position.push(...q); normal.push(-ax, 0.12, -az); color.push(shade[0], shade[1], shade[2]); }
  };
  for (const o of damage.dents) {
    if (o.ay) continue; // (nobody sees the underside)
    const rnd = chance(o.x * 13.7 + o.z * 5.3 + 3), at = surfaceAlong(geometry, o.ax, o.az, o.x, o.z, o.r + 0.4), k = o.depth / 0.16;
    const lines = Math.round((QUALITY.mobile ? 6 : 10) + 24 * k);
    for (let i = 0; i < lines; i++) {
      // (along the side they are long and level, on the front short and every way)
      const level = Math.abs(o.ax) > 0.6, turn = level ? (rnd() - 0.5) * 0.35 : rnd() * Math.PI, len = (level ? 0.2 : 0.08) + rnd() * 0.4 * o.r;
      const s0 = (rnd() - 0.5) * 1.5 * o.r, t0 = o.y + (rnd() - 0.5) * 1.1 * o.r, w = 0.0012 + rnd() * rnd() * 0.0065 * (0.6 + k);
      const tone = rnd(), shade = tone < 0.45 ? [0.035, 0.035, 0.038] : tone < 0.8 ? [0.32, 0.32, 0.33] : [0.16, 0.1, 0.07];
      const steps = Math.max(2, Math.ceil(len / 0.07)), du = Math.cos(turn), dv = Math.sin(turn);
      let before = null;
      for (let j = 0; j <= steps; j++) {
        const u = (j / steps - 0.5) * len, half = w * Math.sin((Math.PI * (j + 0.3)) / (steps + 0.6)), s = s0 + du * u, t = t0 + dv * u + Math.sin(u * 23 + i) * 0.004;
        const now = [at(s - dv * half, t + du * half), at(s + dv * half, t - du * half)];
        if (before) { face(before[0], before[1], now[0], o.ax, o.az, shade); face(now[0], before[1], now[1], o.ax, o.az, shade); }
        before = now;
      }
    }
  }
  for (const [name, end, side] of [['frontLeft', 'front', 1], ['frontRight', 'front', -1], ['rearLeft', 'rear', 1], ['rearRight', 'rear', -1]]) {
    if (!(damage.lamps & LAMP[name]) || !body.lamps?.[end]) continue;
    // The glass gone: a dark hole with a ragged edge, a few shards left standing in it
    const [lx, ly] = body.lamps[end], dir = end === 'front' ? 1 : -1, cz = dir * body.halfL, rnd = chance(lx * 31 + side * 7 + dir * 3 + 11);
    const at = surfaceAlong(geometry, 0, -dir, side * lx, cz, 0.4), ring = [];
    const rs = end === 'front' ? 0.15 : 0.11, rt = end === 'front' ? 0.075 : 0.1;
    for (let j = 0; j < 14; j++) { const a = (j / 14) * Math.PI * 2, q = 0.72 + rnd() * 0.4; ring.push([Math.cos(a) * rs * q, ly + Math.sin(a) * rt * q]); }
    const mid = at(0, ly), pts = ring.map(([s, t]) => at(s, t));
    for (let j = 0; j < 14; j++) face(mid, pts[j], pts[(j + 1) % 14], 0, -dir, [0.012, 0.012, 0.014]);
    for (let j = 0; j < 14; j += 2) {
      const lift = (q) => q && [q[0], q[1], q[2] + dir * 0.004], [s, t] = ring[j];
      face(lift(pts[j]), lift(pts[(j + 1) % 14]), lift(at(s * 0.55, ly + (t - ly) * 0.5)), 0, -dir, end === 'front' ? [0.5, 0.54, 0.56] : [0.3, 0.02, 0.02]);
    }
  }
  // The panes over a hard blow: cracks running out from one place, and round it
  for (const [hurt, ax, az, half] of [[damage.front, 0, -1, body.halfW], [damage.rear, 0, 1, body.halfW], [damage.left, -1, 0, 0], [damage.right, 1, 0, 0]]) {
    if (!body.glassY || hurt < CRACK_FROM) continue;
    const rnd = chance(hurt * 41 + ax * 5 + az * 3 + 17), side = damage.dents.filter((o) => o.ax * ax + o.az * az > 0.7).sort((a, b) => b.depth - a.depth)[0];
    const cx = half ? (rnd() - 0.5) * half : -ax * body.halfW, cz = half ? -az * body.halfL : Math.max(-body.halfL * 0.35, Math.min(body.halfL * 0.3, side?.z ?? 0));
    const at = surfaceAlong(all, ax, az, cx, cz, 1, 0.12, half ? 2.2 : 0.6), size = 0.22 + 0.3 * Math.min(1, hurt), rays = QUALITY.mobile ? 9 : 14, arms = [];
    const line = (a, b, w) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (-(b[1] - a[1]) / l) * w, v = ((b[0] - a[0]) / l) * w;
      const q = [at(a[0] - u, a[1] - v), at(a[0] + u, a[1] + v), at(b[0] - u * 0.6, b[1] - v * 0.6), at(b[0] + u * 0.6, b[1] + v * 0.6)];
      if (q.some((o) => !o) || Math.hypot(q[0][0] - q[2][0], q[0][1] - q[2][1], q[0][2] - q[2][2]) > 0.4) return; // (over the edge of the pane)
      face(q[0], q[1], q[2], ax, az, CRACK); face(q[2], q[1], q[3], ax, az, CRACK);
    };
    for (let j = 0; j < rays; j++) {
      const turn = ((j + rnd() * 0.7) / rays) * Math.PI * 2, reach = size * (0.55 + rnd() * 0.75), arm = [[0, body.glassY]];
      for (let k = 1; k <= 4; k++) arm.push([Math.cos(turn + (rnd() - 0.5) * 0.25) * reach * (k / 4), body.glassY + Math.sin(turn + (rnd() - 0.5) * 0.25) * reach * (k / 4) * 0.7]);
      arms.push(arm);
      for (let k = 0; k < 4; k++) line(arm[k], arm[k + 1], 0.0042 - k * 0.0007);
    }
    for (const k of [1, 2]) for (let j = 0; j < rays; j++) if (rnd() < 0.8) line(arms[j][k], arms[(j + 1) % rays][k], 0.0022);
  }
  if (!position.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normal), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(color), 3));
  g.computeBoundingSphere();
  return g;
}
const CRACK_FROM = 0.2, CRACK = [0.62, 0.68, 0.7];
let scarMaterial = null;

// ---- On a body -------------------------------------------------------------------------------------------------------------
function dropOwn(geometry) {
  // (disposing takes an attribute's buffer with it: not the paint and the lamps, which the whole body draws with)
  for (const [name, a] of Object.entries(geometry.attributes)) if (a.isInstancedBufferAttribute) geometry.deleteAttribute(name);
  geometry.dispose();
}
// The parts of a body that take a dent: the mesh with what hangs on it (the T3's panes), or, of a model that is a group (the
// missions' vehicles), the parts that stand unturned in its own frame, the largest first (not its wheels, doors, tools)
function panels(body) {
  if (body.isMesh) return [body, ...body.children];
  const own = body.children.filter((m) => m.isMesh && m.name !== 'VehicleScars' && !m.material?.transparent && m.position.lengthSq() < 1e-6 && m.quaternion.w > 0.99999 && m.geometry.attributes.normal);
  return own.sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count);
}
/** The body `mesh` whole again */
export function undent(mesh) {
  for (const m of mesh.isMesh ? panels(mesh) : mesh.children) {
    const whole = m.userData.whole;
    if (!whole) continue;
    const worn = m.geometry;
    m.geometry = whole;
    m.userData.whole = null;
    if (worn !== whole) dropOwn(worn);
  }
  const scars = mesh.userData.scars;
  if (scars) { scars.removeFromParent(); scars.geometry.dispose(); mesh.userData.scars = null; }
}
/** `damage` shown on the body `mesh` (or a group: panels); `body` as for scarGeometry */
export function showDamage(mesh, damage, body) {
  undent(mesh);
  if (!damage?.dents.length) return;
  let dented = null;
  const all = [];
  for (const m of panels(mesh)) {
    if (!m.isMesh) continue;
    const g = dentGeometry(m.geometry, damage.dents);
    if (!g) continue;
    m.userData.whole = m.geometry;
    m.geometry = g;
    all.push(g);
    if (m === mesh || !mesh.isMesh) dented = mesh.isMesh ? g : all;
  }
  const marks = dented && scarGeometry(dented, damage, body, all);
  if (!marks) return;
  scarMaterial ??= new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const scars = new THREE.Mesh(marks, scarMaterial);
  scars.name = 'VehicleScars';
  scars.receiveShadow = true;
  mesh.userData.scars = scars;
  mesh.add(scars);
}
