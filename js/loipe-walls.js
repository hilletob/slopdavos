import * as THREE from 'three/webgpu';
import { mix, mx_noise_float, positionLocal, positionWorld, vec3 } from 'three/tsl';
import { groundHeight, inOpening, trailFloor } from './terrain.js';
import { mappedRoadAt } from './mapped-geometry.js';
import { winter } from './season.js';
import { QUALITY } from './quality.js';
import { CLEARED } from './course-clear.js';
import { WALL, trailGrid, wallSites } from './loipe-walls-data.js';

// js/loipe-walls.js
// The walls of broken snow the groomer's tiller throws up along both edges of a Loipe, as on the user's film of the Dischma
// trail (26 December 2026). 52 km of trails have over 40,000 pieces of them: only those round the camera are there, one
// instanced mesh a shape, set anew when the camera has gone STEP metres.

const FAR = QUALITY.mobile ? 34 : 95, MAX = QUALITY.mobile ? 60 : 320, STEP = QUALITY.mobile ? 6 : 12, SHAPES = 3;

/** A piece along z: an uneven bank, steep to the trail (-x), with lumps lying on and before it */
function pieceGeometry(seed) {
  let s = seed * 7919 + 17;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const rows = QUALITY.mobile ? 8 : 18, across = [[-0.3, 0], [-0.24, 0.45], [-0.13, 0.85], [0, 1], [0.14, 0.86], [0.3, 0.5], [0.55, 0]], last = across.length - 1, pos = [], L = WALL.length + 0.16;
  const P = Array.from({ length: rows + 1 }, (_, i) => {
    const end = i === 0 || i === rows, h = WALL.height * (end ? 0.8 : 0.66 + rand() * 0.42); // (the ends alike: one piece runs into the next)
    return across.map(([x, y], k) => [x + (end || k === last ? 0 : (rand() - 0.5) * 0.1), y * h * (end ? 1 : 0.8 + rand() * 0.4) - (y ? 0 : 0.12), (i / rows - 0.5) * L + (end ? 0 : (rand() - 0.5) * 0.09)]);
  });
  const tri = (a, b, c) => pos.push(...a, ...b, ...c);
  for (let i = 0; i < rows; i++) for (let k = 0; k < last; k++) { const a = P[i][k], b = P[i + 1][k], c = P[i + 1][k + 1], d = P[i][k + 1]; tri(a, b, c); tri(a, c, d); }
  for (let n = 0; n < (QUALITY.mobile ? 8 : 22); n++) {
    const r = 0.025 + rand() ** 2 * 0.075, x = -0.42 + rand() * 0.72, z = (rand() - 0.5) * WALL.length, y = x < -0.24 ? r * 0.4 : WALL.height * (0.55 + rand() * 0.45), g = new THREE.OctahedronGeometry(r, 0);
    g.rotateX(rand() * 3); g.rotateY(rand() * 3); g.scale(1, 0.75, 1.15); g.translate(x, y, z);
    pos.push(...g.attributes.position.array);
    g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals(); // (no shared corners: every face its own)
  return g;
}

function material() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.75, metalness: 0 });
  m.colorNode = QUALITY.simpleMaterials ? vec3(0.78, 0.82, 0.9) : mix(vec3(0.72, 0.77, 0.86), vec3(0.84, 0.87, 0.93), mx_noise_float(positionWorld.mul(5)).mul(0.5).add(0.5));
  m.positionNode = positionLocal.mul(winter);
  return m;
}

const DRIVEN = (r) => !/path|footway|track|steps|cycleway|bridleway|pedestrian/.test(r.kind || r.highway || '');

/** The walls of `trails` [{ pts, half (m to the edge) }]; { group, update(camera position) } */
export function buildLoipeWalls(trails) {
  const group = new THREE.Group(), grid = trailGrid(trails), mat = material();
  group.name = 'Loipen walls';
  const meshes = Array.from({ length: SHAPES }, (_, k) => {
    const mesh = new THREE.InstancedMesh(pieceGeometry(k + 1), mat, MAX);
    mesh.name = `Loipen walls ${k}`;
    mesh.count = 0;
    mesh.receiveShadow = true;
    mesh.castShadow = !QUALITY.mobile;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  const m = new THREE.Matrix4(), out = new THREE.Vector3(), up = new THREE.Vector3(), way = new THREE.Vector3();
  let x0 = Infinity, z0 = Infinity, version = 0;
  const update = (eye) => {
    if (!(winter.value > 0) || version === CLEARED.version && Math.hypot(eye.x - x0, eye.z - z0) < STEP) return;
    version = CLEARED.version; x0 = eye.x; z0 = eye.z;
    const n = Array(SHAPES).fill(0);
    for (const p of wallSites(grid, x0, z0, FAR)) {
      const k = p.shape % SHAPES;
      if (n[k] >= MAX || CLEARED.test?.(p.x, p.z)) continue;
      const y = groundHeight(p.x, p.z), a = groundHeight(p.x - p.ux * 1.2, p.z - p.uz * 1.2), b = groundHeight(p.x + p.ux * 1.2, p.z + p.uz * 1.2);
      // (none over a brook, on a bridge, across a street)
      if (!(Math.abs(y - groundHeight(p.cx, p.cz)) < 0.8) || Math.abs(b - a) > 1.2 || mappedRoadAt(p.x, p.z, DRIVEN) || inOpening(p.x, p.z, 0.7) || trailFloor(p.cx, p.cz) > -Infinity) continue; // (none in a cutting to an underpass, js/subways.js, nor on the street over it)
      way.set(p.ux * 2.4, b - a, p.uz * 2.4).normalize().multiplyScalar(p.side);
      out.set(-p.uz * p.side, 0, p.ux * p.side); // (away from the trail)
      up.crossVectors(way, out);
      if (up.y < 0) { up.negate(); way.negate(); }
      m.makeBasis(out, up, way).setPosition(p.x, y + 0.08, p.z);
      meshes[k].setMatrixAt(n[k]++, m);
    }
    meshes.forEach((mesh, k) => { mesh.count = n[k]; mesh.instanceMatrix.needsUpdate = true; });
  };
  return { group, update };
}
