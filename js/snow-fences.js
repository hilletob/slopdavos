import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ORTHO_RETOUCH } from './ortho-retouch.js';
import { groundHeight } from './terrain.js';

// Snow fences (Schneezäune): weathered slatted timber walls on posts, ~3 m high, braced on their lee side. The three on
// the Parsennbahn's west side below the Höhenweg were black bars in the orthophoto (js/ortho-retouch.js paints them out
// of the photo); here they stand where the bars lay, a metre short of each end (the bar was fence and shadow).
export const SNOW_FENCES = ORTHO_RETOUCH.filter((m) => /^snow fence/.test(m.id)).map((m) => {
  const L = Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]), ux = (m.b[0] - m.a[0]) / L, uz = (m.b[1] - m.a[1]) / L;
  return { id: m.id, a: [m.a[0] + ux * 1.6, m.a[1] + uz * 1.6], b: [m.b[0] - ux * 1.6, m.b[1] - uz * 1.6] };
});

export const FENCE = { height: 3, spacing: 2.5, post: 0.14, boards: 7, board: 0.16, bottom: 0.45, lean: 1.3 };

/**
 * The parts of a fence from a to b (world x, z), on ground `ground(x, z)`: boxes { x, y, z, w, h, d, yaw, pitch }
 * (centre, size along/up/across the fence, yaw about y so that +x runs along the fence, pitch for the braces).
 * Posts every FENCE.spacing (both ends included), boards in runs between neighbouring posts following the ground, a
 * brace behind every other post (on the side `lee`: +1 towards (-uz, ux) of a→b, -1 the other).
 */
export function fenceParts(a, b, ground, lee = 1) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  const yaw = Math.atan2(-uz, ux), n = Math.max(1, Math.round(L / FENCE.spacing)), out = [];
  const posts = Array.from({ length: n + 1 }, (_, k) => {
    const x = a[0] + ux * (L * k) / n, z = a[1] + uz * (L * k) / n;
    return { x, z, y: ground(x, z) };
  });
  for (const [k, p] of posts.entries()) {
    out.push({ part: 'post', x: p.x, y: p.y + (FENCE.height - 0.3) / 2, z: p.z, w: FENCE.post, h: FENCE.height + 0.3, d: FENCE.post, yaw, pitch: 0 });
    if (k % 2 === 0) {
      // (the lee side)
      const nx = -uz * lee, nz = ux * lee, foot = [p.x + nx * FENCE.lean, p.z + nz * FENCE.lean];
      const fy = ground(...foot), top = p.y + FENCE.height * 0.7, len = Math.hypot(FENCE.lean, top - fy);
      out.push({ part: 'brace', x: (p.x + foot[0]) / 2, y: (top + fy) / 2, z: (p.z + foot[1]) / 2, w: 0.1, h: len, d: 0.1,
        yaw: Math.atan2(-nz, nx), pitch: Math.atan2(FENCE.lean, top - fy), across: true });
    }
  }
  for (let k = 1; k < posts.length; k++) {
    const p = posts[k - 1], q = posts[k], len = Math.hypot(q.x - p.x, q.z - p.z) + FENCE.post;
    const gap = (FENCE.height - FENCE.bottom - FENCE.boards * FENCE.board) / (FENCE.boards - 1);
    const rise = Math.atan2(q.y - p.y, len - FENCE.post);
    for (let i = 0; i < FENCE.boards; i++) {
      const y = (p.y + q.y) / 2 + FENCE.bottom + FENCE.board / 2 + i * (FENCE.board + gap);
      // (the boards on the windward face of the posts)
      out.push({ part: 'board', x: (p.x + q.x) / 2 + uz * lee * 0.09, y, z: (p.z + q.z) / 2 - ux * lee * 0.09, w: len, h: FENCE.board, d: 0.03, yaw, pitch: 0, roll: rise });
    }
  }
  return out;
}

let material = null;
/** The fences as one mesh (one draw), heights on the terrain */
export function buildSnowFences(fences = SNOW_FENCES) {
  material ??= new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(0.2, 0.16, 0.12), roughness: 0.92, metalness: 0 });
  const geos = [], m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), t = new THREE.Vector3();
  for (const f of fences) {
    // (braced on the downhill side)
    const mx = (f.a[0] + f.b[0]) / 2, mz = (f.a[1] + f.b[1]) / 2, L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
    const nx = -(f.b[1] - f.a[1]) / L, nz = (f.b[0] - f.a[0]) / L;
    const lee = groundHeight(mx + nx * 3, mz + nz * 3) < groundHeight(mx - nx * 3, mz - nz * 3) ? 1 : -1;
    for (const p of fenceParts(f.a, f.b, groundHeight, lee)) {
      const g = new THREE.BoxGeometry(p.w, p.h, p.d);
      // braces: tilted towards the fence about their own across axis; boards: rolled with the ground along the fence
      e.set(0, p.yaw, p.across ? p.pitch : p.roll || 0, 'YXZ');
      m.compose(t.set(p.x, p.y, p.z), q.setFromEuler(e), s);
      g.applyMatrix4(m);
      geos.push(g.index ? g.toNonIndexed() : g);
    }
  }
  const mesh = new THREE.Mesh(mergeGeometries(geos, false), material);
  mesh.name = 'Snow fences';
  mesh.userData.terrain = 'absolute'; // (on the terrain's heights already: placeOnTerrain leaves it be)
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}
