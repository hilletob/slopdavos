import * as THREE from 'three/webgpu';

// js/course-clear.js
// While a race has its fences on the meadow (js/missions-nordic.js), nothing of the winter's own stands on its course: no
// walls of snow and no posts of the Loipe (js/loipe-walls.js, js/loipen.js), no stakes of the winter hiking trails and no
// hikers (js/winter-hikes.js, js/winter-hikers.js). `test(x, z)`: true where the race is; null: no race.

export const CLEARED = { test: null, version: 0 };
const heard = [];
export function setCleared(test) { CLEARED.test = test; CLEARED.version++; for (const f of heard) f(); }

/** The instances of `mesh` standing at `sites` [{ x, z }] on a race's course are gone while it lasts */
export function clearable(mesh, sites) {
  const gone = new Map(), none = new THREE.Matrix4().makeScale(0, 0, 0);
  heard.push(() => {
    if (!CLEARED.test && !gone.size) return;
    for (const [i, was] of gone) mesh.setMatrixAt(i, was);
    gone.clear();
    if (CLEARED.test) sites.forEach((p, i) => { if (!CLEARED.test(p.x, p.z)) return; const was = new THREE.Matrix4(); mesh.getMatrixAt(i, was); gone.set(i, was); mesh.setMatrixAt(i, none); });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return mesh;
}
