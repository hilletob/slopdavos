// Mobile views of the individual buildings. The builders register surveyed
// footprints and swissBUILDINGS3D exclusions when their modules are imported.
// Only their render meshes follow the camera. Colliders are available at once.
import * as THREE from 'three/webgpu';
import { attribute } from 'three/tsl';
import { snowyRoof } from './season.js';
import { releaseRenderState } from './gpu-memory.js';
import { disposeBuildingMaterial } from './building-kit.js';

const NEAR = 135, MID = 580, MAX_NEAR = 8;

export async function loadLandmarkData() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(new URL('../data/landmark-lod.bin', import.meta.url), { signal: controller.signal });
    if (!response.ok) throw new Error('landmark-lod.bin HTTP ' + response.status);
    return parseLandmarkData(await response.arrayBuffer());
  } finally {
    clearTimeout(timer);
  }
}

// tools/bake-landmarks.mjs writes a JSON header and a compact indexed triangle
// stream. Keep the bytes for a return visit, never a second live BufferGeometry.
export function parseLandmarkData(buffer) {
  const size = new DataView(buffer).getUint32(0, true);
  const { version, models } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
  if (version !== 1) throw new Error('Unknown landmark data version');
  const data = new DataView(buffer, 4 + size);
  for (const model of Object.values(models)) {
    for (const [offset, faces, points] of [model.mid, model.far]) {
      if (offset + points * 6 + faces * 9 > data.byteLength) throw new Error('Incomplete landmark data');
    }
  }
  return { data, models };
}

function proxyGeometry(data, model, level) {
  const [offset, faces, points] = model[level];
  const positions = new Float32Array(faces * 9);
  const colours = new Uint8Array(faces * 9);
  const scale = model.max.map((v, k) => (v - model.min[k]) / 65535);
  let out = 0;
  for (let i = 0, f = offset + points * 6; i < faces; i++, f += 9) {
    for (let j = 0; j < 3; j++) {
      const p = offset + data.getUint16(f + 2 * j, true) * 6;
      for (let k = 0; k < 3; k++) {
        positions[out] = model.min[k] + scale[k] * data.getUint16(p + k * 2, true);
        colours[out++] = data.getUint8(f + 6 + k);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3, true));
  g.computeVertexNormals();
  return g;
}

function release(root, shared) {
  root.removeFromParent();
  const materials = new Set();
  root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    releaseRenderState(mesh);
    mesh.geometry.dispose();
    if (mesh.material !== shared) materials.add(mesh.material);
  });
  for (const m of materials) disposeBuildingMaterial(m);
}

export function createLandmarkStream(scene, { data, models }, compact) {
  const root = new THREE.Group();
  root.name = 'StreamedLandmarks';
  root.userData.terrain = 'absolute';
  scene.add(root);
  const shared = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, side: THREE.DoubleSide });
  shared.colorNode = snowyRoof(attribute('color', 'vec3'), 1);
  const entries = [], last = new THREE.Vector3(Infinity, Infinity, Infinity);
  const lastAhead = new THREE.Vector3();
  let jobs = [], built = 0, dropped = 0;

  function replace(entry, level) {
    // Construct off-scene. If a builder fails the previous level stays visible.
    const next = new THREE.Group();
    next.name = entry.key + ' ' + level;
    try {
      if (level === 'near') entry.build(next);
      else next.add(new THREE.Mesh(proxyGeometry(data, entry.model, level), shared));
      compact([next]);
      next.updateMatrixWorld(true);
    } catch (error) {
      release(next, shared);
      throw error;
    }
    root.add(next);
    if (entry.object) release(entry.object, shared);
    if (entry.level === 'near') dropped++;
    if (level === 'near') built++;
    entry.object = next;
    entry.level = level;
  }

  function plan(camera, ahead) {
    last.copy(camera);
    lastAhead.copy(ahead);
    for (const e of entries) {
      e.distance = e.box.distanceToPoint(camera);
      // Give buildings up the street a head start. Keep those immediately
      // beside the camera first, even when turning in a crowded area.
      e.priority = Math.min(e.distance, 10 + e.box.distanceToPoint(ahead)) - (e.level === 'near' ? 45 : 0);
    }
    // A wider exit threshold prevents oscillation along a street. Bound the
    // number of detailed groups even where multiple street rows overlap.
    entries.sort((a, b) => a.priority - b.priority);
    jobs = [];
    for (const [i, e] of entries.entries()) {
      const level = i < MAX_NEAR && e.priority <= NEAR ? 'near'
        : e.distance <= MID + (e.level === 'far' ? 0 : 120) ? 'mid' : 'far';
      if (level === e.level || e.failed) continue;
      const job = { entry: e, level };
      if (e.level === 'near') jobs.unshift(job);
      else jobs.push(job);
    }
  }

  return {
    add(key, build) {
      const model = models[key];
      if (!model) return build(scene);
      const box = new THREE.Box3(new THREE.Vector3(...model.min), new THREE.Vector3(...model.max));
      const entry = { key, model, box, build };
      replace(entry, 'far');
      entries.push(entry);
      return { colliders: model.colliders };
    },
    update(camera, ahead = camera) {
      if (last.distanceToSquared(camera) > 12 * 12 || lastAhead.distanceToSquared(ahead) > 24 * 24) plan(camera, ahead);
      const job = jobs.shift();
      if (!job) return false;
      try { replace(job.entry, job.level); } catch (error) {
        job.entry.failed = true;
        console.warn('[landmark]', job.entry.key, error);
      }
      return true;
    },
    info() {
      const counts = { near: 0, mid: 0, far: 0, queued: jobs.length, built, dropped };
      for (const e of entries) counts[e.level]++;
      return counts;
    }
  };
}
