import * as THREE from 'three/webgpu';
import { CellLists } from './cell-lists.js';
import { TOWN_DATA } from './city-config.js';
import { pointsOf, sharedPoints } from './flat-points.js';

// Geometry adapters only: rendering stays in the upstream WebGPU/TSL systems.
export const MAPPED_RENDER_CELL = 750;

export function mappedSpatialGroups(items, position = item => item, cell = MAPPED_RENDER_CELL) {
  const cells = new Map();
  for (const item of items) {
    const { x, z } = position(item);
    const key = `${Math.floor(x / cell)}/${Math.floor(z / cell)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(item);
  }
  return cells.values();
}

export function mappedGeometryGroups(geometries, cell = MAPPED_RENDER_CELL) {
  return mappedSpatialGroups(geometries, geometry => {
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    return { x: (min.x + max.x) / 2, z: (min.z + max.z) / 2 };
  }, cell);
}

export const mappedPoints = pointsOf;

export function mappedBounds(points) {
  const b = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (const p of points) {
    b.minX = Math.min(b.minX, p.x); b.maxX = Math.max(b.maxX, p.x);
    b.minZ = Math.min(b.minZ, p.z); b.maxZ = Math.max(b.maxZ, p.z);
  }
  return b;
}

export function mappedPolygonGeometry(ring, holes = [], y = 0) {
  const shape = new THREE.Shape(ring.map(p => new THREE.Vector2(p.x, -p.z)));
  for (const hole of holes) if (hole.length >= 3) shape.holes.push(new THREE.Path(hole.map(p => new THREE.Vector2(p.x, -p.z))));
  const geometry = new THREE.ShapeGeometry(shape, 1);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, y, 0);
  return geometry;
}

export function mappedStrip(a, b, halfWidth, y, offset = 0) {
  const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
  if (len < 0.1) return null;
  const nx = -dz / len, nz = dx / len;
  return mappedPolygonGeometry([
    { x: a.x + nx * (offset - halfWidth), z: a.z + nz * (offset - halfWidth) },
    { x: b.x + nx * (offset - halfWidth), z: b.z + nz * (offset - halfWidth) },
    { x: b.x + nx * (offset + halfWidth), z: b.z + nz * (offset + halfWidth) },
    { x: a.x + nx * (offset + halfWidth), z: a.z + nz * (offset + halfWidth) },
  ], [], y);
}

export const MAPPED_PEDESTRIAN_WAYS = new Set(['footway', 'pedestrian', 'path', 'steps', 'cycleway', 'bridleway']);
let segments;
let roadIndex; // cell of 64 m -> the numbers of the streets' segments in it
const roadCell = (gx, gz) => gx * 65536 + gz;
export function mappedRoadSegments() {
  if (segments) return segments;
  segments = [];
  for (const road of TOWN_DATA.roads || []) {
    if (road.tunnel || !road.pts) continue;
    const points = sharedPoints(road.pts);
    // (a corner less than 0.8 m after the last one is left out, the way's two ends never: its pieces join on, without the
    // slot across the street that leaving out the short piece alone would leave)
    const kept = points.slice(0, 1), last = points[points.length - 1];
    for (let i = 1; i < points.length; i++) if (Math.hypot(points[i].x - kept[kept.length - 1].x, points[i].z - kept[kept.length - 1].z) >= 0.8) kept.push(points[i]);
    if (kept.length > 1) kept[kept.length - 1] = last;
    for (let i = 1; i < kept.length; i++) {
      const a = kept[i - 1], b = kept[i], len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 0.8) continue;
      const s = { a, b, len, road, width: road.width || 6, ux: (b.x - a.x) / len, uz: (b.z - a.z) / len,
        pedestrian: MAPPED_PEDESTRIAN_WAYS.has(road.kind), bridge: !!road.bridge };
      segments.push(s);
    }
  }
  roadIndex = new CellLists((put) => segments.forEach(({ a, b, pedestrian }, n) => {
    if (pedestrian) return;
    for (let x = Math.floor(Math.min(a.x, b.x) / 64); x <= Math.floor(Math.max(a.x, b.x) / 64); x++) {
      for (let z = Math.floor(Math.min(a.z, b.z) / 64); z <= Math.floor(Math.max(a.z, b.z) / 64); z++) put(roadCell(x, z), n);
    }
  }));
  return segments;
}

/** Whether (x, z) lies on the strip of the segment `s` */
export function onSegment(s, x, z) {
  const dx = x - s.a.x, dz = z - s.a.z, along = dx * s.ux + dz * s.uz;
  return along >= 0 && along <= s.len && Math.abs(dz * s.ux - dx * s.uz) <= s.width / 2;
}
/** The segment of a road (no footway, no tunnel) whose strip holds (x, z) and whose road `accept` takes, or null */
export function mappedRoadAt(x, z, accept = () => true) {
  mappedRoadSegments();
  const pad = 12; // (the index holds the centrelines: half the widest street)
  for (let gx = Math.floor((x - pad) / 64); gx <= Math.floor((x + pad) / 64); gx++) {
    for (let gz = Math.floor((z - pad) / 64); gz <= Math.floor((z + pad) / 64); gz++) {
      const list = roadIndex.slot(roadCell(gx, gz));
      if (list >= 0) for (let k = roadIndex.start[list]; k < roadIndex.start[list + 1]; k++) {
        const s = segments[roadIndex.values[k]];
        if (onSegment(s, x, z) && accept(s.road)) return s;
      }
    }
  }
  return null;
}

export function nearestMappedRoad(x, z, reach = 40) {
  mappedRoadSegments();
  let best = null, bestD = reach * reach;
  for (let gx = Math.floor((x - reach) / 64); gx <= Math.floor((x + reach) / 64); gx++) {
    for (let gz = Math.floor((z - reach) / 64); gz <= Math.floor((z + reach) / 64); gz++) {
      const list = roadIndex.slot(roadCell(gx, gz));
      if (list >= 0) for (let k = roadIndex.start[list]; k < roadIndex.start[list + 1]; k++) {
        const s = segments[roadIndex.values[k]];
        const t = Math.max(0, Math.min(s.len, (x - s.a.x) * s.ux + (z - s.a.z) * s.uz));
        const px = s.a.x + s.ux * t, pz = s.a.z + s.uz * t;
        const d2 = (px - x) ** 2 + (pz - z) ** 2;
        if (d2 < bestD) { bestD = d2; best = { ...s, x: px, z: pz, distance: Math.sqrt(d2) }; }
      }
    }
  }
  return best;
}
