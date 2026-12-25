// js/post-fall.js
// Posts drawn as instances (the hiking signposts, js/tour-routes.js and js/winter-hikes.js) that are solid and go down under
// a vehicle at speed, like the lamp and sign posts of the streets: js/controllers.js setKnockablePosts stops the player at
// each { x, z, r } and calls set.fall(post, dirX, dirZ). The post then turns about its foot in the direction of travel over
// FALL_MS and lies there for the session.
import * as THREE from 'three';

export const FALL_MS = 600;
const FALL_ANGLE = (Math.PI / 2) * 0.97;
const _t = new THREE.Matrix4(), _r = new THREE.Matrix4(), _axis = new THREE.Vector3();

/** `m`: a post's matrix turned by the share `f` (0-1) of its fall towards (dx, dz), about its foot, into `out` */
export function fallMatrix(m, dx, dz, f, sink = 0.3, out = new THREE.Matrix4()) {
  const e = m.elements, y = e[13] + sink; // (the foot: where it comes out of the ground)
  _r.makeRotationAxis(_axis.set(dz, 0, -dx).normalize(), FALL_ANGLE * f * f); // (gaining speed as it goes)
  out.makeTranslation(-e[12], -y, -e[14]).premultiply(_r).premultiply(_t.makeTranslation(e[12], y, e[14]));
  return out.multiply(m);
}

/** The instance standing at (x, z) among the instanced meshes under `group` (culling may have cut the mesh into squares) */
export function instanceAt(group, x, z) {
  for (const mesh of group.children) {
    if (!mesh.isInstancedMesh) continue;
    const a = mesh.instanceMatrix.array;
    for (let i = 0; i < mesh.count; i++) if (Math.abs(a[i * 16 + 12] - x) < 0.01 && Math.abs(a[i * 16 + 14] - z) < 0.01) return { mesh, i };
  }
  return null;
}

/**
 * The knockable posts for `sites` [{ x, z }], drawn under `group`. `stands()`: whether they are there at all just now
 * (the winter trails' only in winter); `sink`: how deep their foot is in the ground
 */
export function knockablePosts(group, sites, { r = 0.06, sink = 0.3, stands = null } = {}) {
  const set = {
    fall(post, dx, dz) {
      const at = instanceAt(group, post.x, post.z);
      if (!at) return;
      const base = new THREE.Matrix4(), t0 = performance.now();
      at.mesh.getMatrixAt(at.i, base);
      const step = () => {
        const f = Math.min(1, (performance.now() - t0) / FALL_MS);
        at.mesh.setMatrixAt(at.i, fallMatrix(base, dx, dz, f, sink));
        at.mesh.instanceMatrix.needsUpdate = true;
        if (f < 1) requestAnimationFrame(step);
      };
      step();
    }
  };
  return sites.map(({ x, z }, i) => {
    const post = { x, z, r, set, i, down: false };
    // (js/controllers.js passes over the fallen ones: a post that is not there counts as one)
    Object.defineProperty(post, 'fallen', { get: () => post.down || !!(stands && !stands()), set: (v) => { post.down = v; } });
    return post;
  });
}
