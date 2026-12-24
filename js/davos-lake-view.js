import * as THREE from 'three/webgpu';
import { float, fract, mix, mx_noise_float, normalWorld, positionWorld, smoothstep, uniform, vec3 } from 'three/tsl';
import { FULL, LAKE_BOX, LOWEST, inLake, lakeBed, lakeFrozen, lakeLevel, lakeOut, layBed } from './davos-lake.js';
import { TERRAIN } from './terrain.js';
import { winter } from './season.js';
import { QUALITY } from './quality.js';

// js/davos-lake-view.js
// The Davosersee drawn down in winter (js/davos-lake.js): its water (js/city-grid.js hands over the mesh) goes down with the
// level and freezes, its banks come to light: silt under wind-blown snow, the rims of the ice of earlier levels one under the
// other, and the floes that stayed lying on the slope when the water went away from under them.

const LIFT = 0.04, uLevel = uniform(FULL);

function bedMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
  const y = positionWorld.y, over = y.sub(uLevel), snowC = vec3(0.72, 0.75, 0.8), silt = vec3(0.17, 0.15, 0.12);
  if (QUALITY.simpleMaterials) {
    const rim = smoothstep(0.86, 0.94, fract(y.div(1.4)));
    m.colorNode = mix(mix(silt, snowC, winter.mul(0.78)), vec3(0.45, 0.55, 0.62), rim.mul(winter).mul(0.5));
    return m;
  }
  const broad = mx_noise_float(positionWorld.xz.mul(0.045)).mul(0.5).add(0.5), fine = mx_noise_float(positionWorld.xz.mul(0.6)).mul(0.5).add(0.5);
  // the snow: thin and patchy on the freshly bared, steeper ground, whole further up
  const lies = smoothstep(0.32, 0.62, broad.mul(0.55).add(fine.mul(0.25)).add(smoothstep(0.3, 5, over).mul(0.3)).add(normalWorld.y.sub(0.94).mul(2.5)));
  const stones = mix(silt.mul(0.75), silt.mul(1.5), fine);
  // the rims of the ice left behind every metre or so: a pale edge, its shadow under it
  // (broken off here, whole there, and not a ruler's distance apart)
  const step = fract(y.div(1.6).add(broad.mul(1.5)).add(fine.mul(0.06))), kept = smoothstep(0.42, 0.7, mx_noise_float(positionWorld.xz.mul(0.02).add(37)).mul(0.5).add(0.5).mul(0.6).add(fine.mul(0.4))), edge = smoothstep(0.8, 0.86, step).mul(smoothstep(0.97, 0.93, step)), shade = smoothstep(0.7, 0.79, step).mul(smoothstep(0.84, 0.8, step));
  const wet = smoothstep(0.7, 0.05, over); // (right over the ice: wet silt, glazed)
  let c = mix(stones, mix(snowC, snowC.mul(0.9), fine), lies.mul(winter));
  c = mix(c, vec3(0.55, 0.66, 0.74), edge.mul(kept).mul(winter).mul(0.7));
  c = c.mul(float(1).sub(shade.mul(kept).mul(winter).mul(0.3)));
  m.colorNode = mix(c, vec3(0.3, 0.36, 0.4), wet.mul(0.6));
  m.roughnessNode = mix(float(0.95), float(0.35), wet.mul(0.8).max(edge.mul(winter).mul(0.6)));
  return m;
}

/** The bed as far as it ever falls dry, on the terrain's own nodes and triangles */
function bedGeometry() {
  const g = layBed(TERRAIN), pos = [], index = [], at = new Map(), low = LOWEST - 1.2;
  const node = (i, j) => { const k = j * g.cols + i; if (!at.has(k)) { at.set(k, pos.length / 3); pos.push(g.minX + i * g.cell, g.y[k], g.minZ + j * g.cell); } return at.get(k); };
  for (let j = 0; j < g.rows - 1; j++) for (let i = 0; i < g.cols - 1; i++) {
    const q = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]], ys = q.map(([a, b]) => g.y[b * g.cols + a]);
    if (Math.max(...ys) < low || !q.some(([a, b]) => inLake(g.minX + a * g.cell, g.minZ + b * g.cell))) continue;
    const [a, b, c, d] = q.map(([p, r]) => node(p, r));
    index.push(a, d, b, a, c, d); // (the diagonal from the least x and z, as the terrain's)
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index); geo.computeVertexNormals();
  return geo;
}
function floes() {
  const n = QUALITY.mobile ? 240 : 950, sides = 7, pos = [], rnd = (() => { let s = 7919; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const ring = Array.from({ length: sides }, (_, i) => { const a = (i / sides) * Math.PI * 2, r = 0.75 + 0.35 * Math.abs(Math.sin(i * 2.7)); return [Math.cos(a) * r, Math.sin(a) * r]; });
  for (let i = 0; i < sides; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % sides];
    pos.push(0, 1, 0, bx, 1, bz, ax, 1, az); // (the top)
    pos.push(ax, 0, az, ax, 1, az, bx, 1, bz, ax, 0, az, bx, 1, bz, bx, 0, bz);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.4, metalness: 0 });
  mat.colorNode = mix(vec3(0.38, 0.5, 0.58), vec3(0.78, 0.82, 0.86), smoothstep(0.4, 0.8, normalWorld.y));
  const mesh = new THREE.InstancedMesh(geo, mat, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), t = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3(), p = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler();
  let k = 0;
  for (let i = 0; i < n * 60 && k < n; i++) {
    const x = LAKE_BOX[0] + rnd() * (LAKE_BOX[2] - LAKE_BOX[0]), z = LAKE_BOX[1] + rnd() * (LAKE_BOX[3] - LAKE_BOX[1]);
    if (!inLake(x, z)) continue;
    const y = lakeBed(x, z);
    if (y > -0.8 || y < LOWEST - 0.3 || rnd() > 0.25 + 0.75 * Math.abs(Math.sin(y * 2.73))) continue; // (thicker along the levels it stood at)
    const d = 2; nrm.set(lakeBed(x - d, z) - lakeBed(x + d, z), 2 * d, lakeBed(x, z - d) - lakeBed(x, z + d)).normalize();
    q.setFromUnitVectors(up, nrm); e.set((rnd() - 0.5) * 0.3, rnd() * 6.28, (rnd() - 0.5) * 0.3); q.multiply(t.setFromEuler(e));
    const w = 0.6 + rnd() ** 2 * 2.6; s.set(w, 0.18 + rnd() * 0.22, w * (0.6 + rnd() * 0.5)); p.set(x, y - 0.06, z);
    mesh.setMatrixAt(k++, m.compose(p, q, s));
  }
  mesh.count = k; mesh.computeBoundingSphere();
  return mesh;
}

/** The lake's winter dress into `scene`; `water` the lake's own mesh (js/city-grid.js). Returns { update() } for js/main.js' clock */
export function buildLakeView(scene, water) {
  let winterGroup = null, was = null;
  const make = () => {
    const group = new THREE.Group(), bed = new THREE.Mesh(bedGeometry(), bedMaterial()), ice = floes();
    group.name = 'Davosersee drawn down'; bed.name = 'Lake bed'; ice.name = 'Stranded ice';
    group.userData.terrain = 'absolute';
    bed.receiveShadow = ice.receiveShadow = true; ice.castShadow = !QUALITY.mobile;
    for (const o of [group, bed, ice]) o.userData.dynamic = true; // (comes and goes with the season: not recorded, js/static-draws.js)
    group.add(bed, ice); scene.add(group); group.updateMatrixWorld(true);
    return group;
  };
  return {
    update() {
      const y = lakeLevel(), out = lakeOut(), key = `${y.toFixed(2)}${out}${lakeFrozen()}`;
      if (key === was) return;
      was = key; uLevel.value = y;
      if (water) { water.position.y = y + LIFT; water.updateMatrixWorld(true); }
      if (out && !winterGroup) winterGroup = make();
      if (winterGroup) winterGroup.visible = out;
    }
  };
}
