// js/survey-walls.js — the garden, yard and terrace walls and the outdoor stairs of the cadastral survey (js/survey-walls-data.js,
// tools/build-survey-walls.mjs), on the ground as it lies: beside the streets' retaining walls, which stand in cuts of the terrain
// (js/street-walls.js), and of the same concrete and rubble stone. Not where something solid stands already: the houses built by hand
// bring their own forecourts, ramps and stairs. One mesh per tile; solid for the player and the vehicles.
import * as THREE from 'three/webgpu';
import { QUALITY } from './quality.js';
import { KIND } from './street-walls-data.js';
import { wallMaterial } from './street-walls.js';
import { SURVEY_STAIRS, SURVEY_WALLS } from './survey-walls-data.js';
import { groundHeight } from './terrain.js';

const TILE = QUALITY.mobile ? 1024 : 256, BURY = 0.6, COPE = 0.1, TREAD = 0.05;

/** Whether a solid thing of `colliders` stands at (x, z), at the height y */
export function solidAt(colliders, cell = 24) {
  const cells = new Map();
  for (const c of colliders) for (let a = Math.floor(c.minX / cell); a <= Math.floor(c.maxX / cell); a++) for (let b = Math.floor(c.minZ / cell); b <= Math.floor(c.maxZ / cell); b++) {
    const k = a * 65536 + b;
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(c);
  }
  return (x, z, y, pad = 0.15) => (cells.get(Math.floor(x / cell) * 65536 + Math.floor(z / cell)) || []).some((c) => {
    if (x < c.minX - pad || x > c.maxX + pad || z < c.minZ - pad || z > c.maxZ + pad || (c.maxY !== undefined && c.maxY < y - 0.2) || (c.minY !== undefined && c.minY > y + 2.5)) return false;
    if (!c.obb) return true;
    const dx = x - c.obb.cx, dz = z - c.obb.cz;
    return Math.abs(dx * c.obb.cs - dz * c.obb.sn) < c.obb.hx + pad && Math.abs(dx * c.obb.sn + dz * c.obb.cs) < c.obb.hz + pad;
  });
}

/** Triangles with their walls' running metre and kind, tile by tile */
function tiles() {
  const all = new Map();
  return {
    all,
    at(x, z) {
      const k = `${Math.floor(x / TILE)}/${Math.floor(z / TILE)}`;
      if (!all.has(k)) all.set(k, { p: [], uv: [], kind: [] });
      return all.get(k);
    }
  };
}
const V = () => new THREE.Vector3(), e1 = V(), e2 = V(), n = V();
/** A quad a b c d (round its outline), turned to face `out` */
function quad(t, a, b, c, d, out, kind, u0 = 0, u1 = 1) {
  n.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
  const list = n.dot(out) >= 0 ? [[a, u0], [b, u1], [c, u1], [a, u0], [c, u1], [d, u0]] : [[a, u0], [c, u1], [b, u1], [a, u0], [d, u0], [c, u1]];
  for (const [q, u] of list) { t.p.push(q.x, q.y, q.z); t.uv.push(u, 0); t.kind.push(kind); }
}

/** A wall's box: its two faces and ends into the ground, the coping on top */
function wall(t, [ax, az, bx, bz, thick, ya, yb, kind], ground, s) {
  const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, h = thick / 2, body = kind === 1 ? KIND.rubble : KIND.concrete;
  const at = (x, z, side, y) => new THREE.Vector3(x - uz * h * side, y, z + ux * h * side);
  const foot = (x, z, side) => Math.min(ground(x - uz * h * side, z + ux * h * side), ground(x, z)) - BURY;
  for (const side of [-1, 1]) quad(t, at(ax, az, side, foot(ax, az, side)), at(bx, bz, side, foot(bx, bz, side)), at(bx, bz, side, yb), at(ax, az, side, ya), new THREE.Vector3(-uz * side, 0, ux * side), body, s, s + L);
  const low = Math.min(foot(ax, az, 1), foot(ax, az, -1)), end = Math.min(foot(bx, bz, 1), foot(bx, bz, -1));
  quad(t, at(ax, az, -1, low), at(ax, az, 1, low), at(ax, az, 1, ya), at(ax, az, -1, ya), new THREE.Vector3(-ux, 0, -uz), body);
  quad(t, at(bx, bz, -1, end), at(bx, bz, 1, end), at(bx, bz, 1, yb), at(bx, bz, -1, yb), new THREE.Vector3(ux, 0, uz), body);
  quad(t, at(ax, az, -1, ya), at(bx, bz, -1, yb), at(bx, bz, 1, yb), at(ax, az, 1, ya), new THREE.Vector3(0, 1, 0), KIND.coping, s, s + L);
}

/** A flight: each step level, a hand over the ground at its upper edge, so that whoever climbs it walks on the steps */
function flight(t, [x, z, yaw, length, width, steps], ground) {
  const dx = Math.cos(yaw), dz = Math.sin(yaw), px = -dz * width / 2, pz = dx * width / 2, up = new THREE.Vector3(0, 1, 0), back = new THREE.Vector3(-dx, 0, -dz);
  let before = -Infinity;
  for (let i = 0; i < steps; i++) {
    const s0 = -length / 2 + (length * i) / steps, s1 = s0 + length / steps, ex = x + dx * s1, ez = z + dz * s1;
    const y = Math.max(before, ground(ex, ez), ground(ex + px, ez + pz), ground(ex - px, ez - pz)) + (before > ground(ex, ez) ? 0 : TREAD);
    const c = (s, k, h) => new THREE.Vector3(x + dx * s + px * k, h, z + dz * s + pz * k), low = Math.min(ground(x + dx * s0, z + dz * s0), Number.isFinite(before) ? before : Infinity) - 0.3;
    quad(t, c(s0, -1, y), c(s1, -1, y), c(s1, 1, y), c(s0, 1, y), up, KIND.coping, 0, 0.5);
    quad(t, c(s0, -1, low), c(s0, 1, low), c(s0, 1, y), c(s0, -1, y), back, KIND.concrete);
    for (const k of [-1, 1]) quad(t, c(s0, k, low), c(s1, k, low), c(s1, k, y), c(s0, k, y), new THREE.Vector3(px * k, 0, pz * k), KIND.concrete);
    before = y;
  }
}

/** The walls that stand: those of `list` with nothing solid where they would be */
export const standing = (list, solid) => list.filter(([ax, az, bx, bz, , ya, yb]) => [0.15, 0.5, 0.85].filter((f) => solid(ax + (bx - ax) * f, az + (bz - az) * f, (ya + yb) / 2 - 0.5)).length < 2);

export function wallColliders(list, ground = groundHeight) {
  return list.map(([ax, az, bx, bz, thick, ya, yb]) => {
    const L = Math.hypot(bx - ax, bz - az) || 1, cs = (bx - ax) / L, sn = -(bz - az) / L, hx = L / 2, hz = Math.max(0.12, thick / 2), cx = (ax + bx) / 2, cz = (az + bz) / 2;
    const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz, lo = Math.min(ground(ax, az), ground(bx, bz)) - 0.5;
    return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: lo, minY: lo, maxY: Math.max(ya, yb) + COPE, obb: { cx, cz, hx, hz, cs, sn } };
  });
}

/** Into `scene`, clear of `solids` (the colliders of everything else, at world heights): { group, colliders, stats } */
export function buildSurveyWalls(scene, solids = []) {
  const group = new THREE.Group();
  group.name = 'Survey walls';
  group.userData.terrain = 'absolute';
  const solid = solidAt(solids), walls = standing(SURVEY_WALLS, solid), stairs = SURVEY_STAIRS.filter(([x, z]) => !solid(x, z, groundHeight(x, z) + 0.3));
  const t = tiles();
  let s = 0;
  for (const w of walls) { wall(t.at(w[0], w[1]), w, groundHeight, s); s = (s + Math.hypot(w[2] - w[0], w[3] - w[1])) % 1000; }
  for (const f of stairs) flight(t.at(f[0], f[1]), f, groundHeight);
  const material = wallMaterial();
  let triangles = 0;
  for (const [key, { p, uv, kind }] of t.all) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
    g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, material);
    mesh.name = `Survey walls ${key}`;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    triangles += p.length / 9;
  }
  scene.add(group);
  return { group, colliders: wallColliders(walls), stats: { walls: walls.length, of: SURVEY_WALLS.length, stairs: stairs.length, triangles, meshes: t.all.size } };
}
