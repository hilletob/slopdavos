import * as THREE from 'three/webgpu';
import { GREEN_ROOFS } from './green-roofs-data.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';

// js/green-roofs.js
// Grass on the garages and low wings that carry a garden or a lawn (seen in swisstopo's aerial picture of 2025): one mesh
// for the whole valley, a hand over the flat roofs the houses' own modules build. Heights and outlines: js/green-roofs-data.js,
// written by tools/build-green-roofs.mjs.

const GRASS = [0.105, 0.16, 0.06], OVER = 0.05;

/** Builds the lawns into `scene`. Returns { group } */
export function buildGreenRoofs(scene) {
  const at = [], root = new THREE.Group();
  for (const [y, flat] of GREEN_ROOFS) {
    const ring = [];
    for (let i = 0; i < flat.length; i += 2) ring.push(new THREE.Vector2(flat[i], flat[i + 1]));
    for (const t of THREE.ShapeUtils.triangulateShape(ring, [])) {
      const [a, b, c] = t.map((k) => ring[k]), up = (b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y) > 0;
      for (const p of up ? [a, b, c] : [a, c, b]) at.push(p.x, y + OVER, p.y);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const mesh = new THREE.Mesh(g, SIMPLE_SKINS.snowRoof(GRASS, 1));
  mesh.name = 'Green roofs';
  mesh.receiveShadow = true;
  root.name = 'Green roofs';
  root.userData.terrain = 'absolute';
  root.add(mesh);
  scene.add(root);
  return { group: root };
}
