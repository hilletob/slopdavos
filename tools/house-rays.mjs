// What tools/check-houses.mjs and tools/build-house-gaps.mjs share: the modules that build houses (js/main.js), built off
// the page as the phone builds them, and rays through their triangles
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import * as THREE from 'three/webgpu';
import { QUALITY, QUALITY_PROFILES } from '../js/quality.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const noop = () => {}, context = new Proxy({ measureText: () => ({ width: 10 }), createLinearGradient: () => ({ addColorStop: noop }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }, { get: (o, k) => o[k] ?? noop, set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => context, style: {} }) };
Object.assign(QUALITY, QUALITY_PROFILES.mobile);

/** The modules that build houses: [slug, the name of its builder]; `only` these slugs */
export function modules(only = []) {
  const main = readFileSync(path.join(ROOT, 'js/main.js'), 'utf8');
  const files = new Map([...main.matchAll(/import \{ (build\w+)[^}]*\} from '\.\/([^']+)\.js'/g)].map((m) => [m[1], m[2]]));
  return [...new Set([...main.matchAll(/(?:model\('\w+', |: )(build\w+)(?:\)|\(scene)/g)].map((m) => m[1]))].filter((f) => files.has(f)).map((f) => [files.get(f), f])
    .filter(([slug]) => { const p = path.join(ROOT, 'js', `${slug}.js`); return existsSync(p) && /building-kit|house-group|landmark-buildings/.test(readFileSync(p, 'utf8')); })
    .filter(([slug]) => slug !== 'subways' && slug !== 'st-johann') // (no houses: the ways under the railway are open, and so is the churchyard)
    .filter(([slug]) => !only.length || only.includes(slug));
}
/** The triangles of a scene in the world: { p (9 numbers), both (drawn from both sides), mesh (its name) } */
export function trianglesOf(scene) {
  const list = [], v = new THREE.Vector3();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    const P = o.geometry?.attributes?.position, ix = o.geometry?.index?.array, m = o.material;
    if (!P || !o.isMesh || o.isInstancedMesh || !m || m.transparent || Array.isArray(m)) return;
    for (let i = 0, n = ix ? ix.length : P.count; i + 2 < n; i += 3) {
      const p = [];
      for (let k = 0; k < 3; k++) { v.fromBufferAttribute(P, ix ? ix[i + k] : i + k).applyMatrix4(o.matrixWorld); p.push(v.x, v.y, v.z); }
      list.push({ p, both: m.side === THREE.DoubleSide, mesh: o.name });
    }
  });
  return list;
}
/** The triangles of a module in 2 m cells, for rays: { tris (9 numbers each), side } */
export function gridOf(list) {
  const cells = new Map(), S = 2;
  list.forEach((t, i) => {
    const p = t.p, x0 = Math.floor(Math.min(p[0], p[3], p[6]) / S), x1 = Math.floor(Math.max(p[0], p[3], p[6]) / S), z0 = Math.floor(Math.min(p[2], p[5], p[8]) / S), z1 = Math.floor(Math.max(p[2], p[5], p[8]) / S);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x * 100003 + z; (cells.get(k) || cells.set(k, []).get(k)).push(i); }
  });
  /** The first face a ray meets within `far`: { t, back, tri } or null */
  return (ox, oy, oz, dx, dy, dz, far) => {
    let best = null, reach = far;
    const l = Math.hypot(dx, dz), steps = Math.ceil((far * l) / 1) + 1, seen = new Set();
    for (let k = 0; k <= steps; k++) {
      const s = l ? Math.min(far, k / l) : 0;
      if (best && s > reach + 3) break;
      // (the cell and, at its edge, the ones beside it)
      const px = ox + dx * s, pz = oz + dz * s;
      for (const [ex, ez] of l ? [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]] : [[0, 0]]) {
        const c = Math.floor((px + ex) / S) * 100003 + Math.floor((pz + ez) / S);
        if (seen.has(c)) continue;
        seen.add(c);
        for (const i of cells.get(c) || []) {
          const p = list[i].p, ax = p[3] - p[0], ay = p[4] - p[1], az = p[5] - p[2], bx = p[6] - p[0], by = p[7] - p[1], bz = p[8] - p[2];
          const hx = dy * bz - dz * by, hy = dz * bx - dx * bz, hz = dx * by - dy * bx, det = ax * hx + ay * hy + az * hz;
          if (Math.abs(det) < 1e-9) continue;
          const f = 1 / det, sx = ox - p[0], sy = oy - p[1], sz = oz - p[2], u = f * (sx * hx + sy * hy + sz * hz);
          if (u < -1e-6 || u > 1 + 1e-6) continue;
          const qx = sy * az - sz * ay, qy = sz * ax - sx * az, qz = sx * ay - sy * ax, v = f * (dx * qx + dy * qy + dz * qz);
          if (v < -1e-6 || u + v > 1 + 1e-6) continue;
          const t = f * (bx * qx + by * qy + bz * qz), back = det < 0 && !list[i].both;
          // (two faces on one spot: the one drawn counts)
          if (t > 1e-4 && (t < reach - 0.004 || (t < reach + 0.004 && best?.back && !back))) { reach = Math.min(t, reach); best = { t, back, tri: list[i] }; }
        }
      }
      if (!l) break;
    }
    return best;
  };
}
/** What one sees along a ray (gridOf's): a face from behind with a wall close behind it is none (it is not drawn) */
export function seen(ray, x, y, z, dx, dy, dz, far) {
  const h = ray(x, y, z, dx, dy, dz, far);
  if (!h?.back) return h;
  let from = h.t;
  for (let i = 0; i < 4; i++) {
    const g = ray(x + dx * (from + 0.002), y + dy * (from + 0.002), z + dz * (from + 0.002), dx, dy, dz, 0.6 - (from - h.t));
    if (!g) return h;
    if (!g.back) return { ...g, t: g.t + from + 0.002 };
    from += g.t + 0.002;
    if (from - h.t > 0.6) return h;
  }
  return h;
}
