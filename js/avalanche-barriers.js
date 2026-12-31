// js/avalanche-barriers.js — the avalanche barriers on the slopes over Davos (js/avalanche-barriers-data.js: the cadastral survey's 30 km):
// steel snow bridges in long rusty rows on the Schiahorn, the Dorfberg and the Jakobshorn, the grey works field by field, the low
// trestles against gliding snow, and a few walls. A work's grate stands on its surveyed line, square to the slope and 15° over
// downhill, on two girders with a prop each. One instanced field for all of them, in cells: the whole work near by, from
// farther off its grate as one plane. In winter the snow lies on their uphill side. Solid for whoever skis, walks or drives into them.
import * as THREE from 'three/webgpu';
import { floor, hash, positionWorld, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BARRIER_LINES, BARRIER_WALLS } from './avalanche-barriers-data.js';
import { groundHeight } from './terrain.js';
import { QUALITY } from './quality.js';
import { cullBetween } from './scene-culling.js';
import { isWinter, onSeasonChange } from './season.js';

// per kind: a field's width (m), the gap to the next, the grate's height square to the slope
export const WORKS = [
  { width: 4, gap: 0, height: 3.3, name: 'steel' },
  { width: 4, gap: 0.6, height: 2.8, name: 'grey' },
  { width: 1.7, gap: 0.3, height: 1.1, name: 'trestle' }
];
const LEAN = 15 * Math.PI / 180, CELL = 200, TILE = 1000, WALL = 1.4;
const NEAR = QUALITY.mobile ? 70 : 200, FAR = QUALITY.mobile ? 2200 : 6000, APART = NEAR + 50;

/** Stretches of `width` with `gap` between them along a flat line [x, z, …]: [ax, az, bx, bz]; they fill it, a little wider or narrower */
export function stretches(line, width, gap = 0) {
  const s = [0];
  for (let i = 2; i < line.length; i += 2) s.push(s[s.length - 1] + Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]));
  const L = s[s.length - 1], n = Math.max(1, Math.round((L + gap) / (width + gap))), w = (L + gap) / n - gap;
  const at = (d) => {
    let i = 1;
    while (i < s.length - 1 && s[i] < d) i++;
    const t = (d - s[i - 1]) / (s[i] - s[i - 1] || 1), o = i * 2;
    return [line[o - 2] + (line[o] - line[o - 2]) * t, line[o - 1] + (line[o + 1] - line[o - 1]) * t];
  };
  return Array.from({ length: n }, (_, k) => [...at(k * (w + gap)), ...at(k * (w + gap) + w)]);
}

/** A field's frame on the slope: origin at the middle of its foot, z down the slope, y square to it (x from b to a), x scaled to its width */
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
export function fieldMatrix([ax, az, bx, bz], work, ground = groundHeight, out = new THREE.Matrix4()) {
  const L = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / L, uz = (bz - az) / L, mx = (ax + bx) / 2, mz = (az + bz) / 2;
  const ya = ground(ax, az), yb = ground(bx, bz), y = (ya + yb) / 2, down = Math.min(2.5, work.height);
  X.set(-ux, (ya - yb) / L, -uz).normalize();
  // (no steeper than the props could stand: a rock step under them is not the slope's)
  Z.set(uz * down, Math.max(-1.6 * down, Math.min(0.2 * down, ground(mx + uz * down, mz - ux * down) - y)), -ux * down);
  Z.addScaledVector(X, -Z.dot(X)).normalize();
  Y.crossVectors(Z, X);
  const s = work.height / WORKS[0].height;
  return out.makeBasis(X.clone().multiplyScalar(L / WORKS[0].width), Y.clone().multiplyScalar(s), Z.clone().multiplyScalar(s)).setPosition(mx, y, mz);
}

// --- The field, 4 m wide and 3.3 m high -----------------------------------------------------------------------------------------------------
const W = WORKS[0].width, H = WORKS[0].height;
/** A bar from a to b in the plane x = const, or along x: a box without its ends (8 triangles) */
function bar(a, b, wide, deep) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), L = from.distanceTo(to);
  const g = new THREE.BoxGeometry(wide, L, deep), keep = g.groups.filter((_, i) => i !== 2 && i !== 3), index = [];
  for (const k of keep) for (let i = 0; i < k.count; i++) index.push(g.index.getX(k.start + i));
  g.setIndex(index); g.clearGroups(); g.deleteAttribute('uv');
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}
const lean = (h, off = 0) => [h * Math.cos(LEAN) + off * Math.sin(LEAN), h * Math.sin(LEAN) - off * Math.cos(LEAN)];
export function fieldGeometry() {
  const parts = [], beams = 8;
  for (const x of [-1.25, 1.25]) {
    parts.push(bar([x, ...lean(-0.5)], [x, ...lean(H)], 0.14, 0.18));
    parts.push(bar([x, -0.6, 2.75], [x, ...lean(H * 0.68)], 0.12, 0.12));
  }
  for (let i = 0; i < beams; i++) {
    const p = lean(0.2 + (i * (H - 0.3)) / (beams - 1), 0.14);
    const g = bar([-W / 2, ...p], [W / 2, ...p], 0.1, 0.17);
    parts.push(g);
  }
  return mergeGeometries(parts, false).toNonIndexed();
}
/** From afar: the grate as one plane, seen from both sides */
function planeGeometry() {
  const g = new THREE.PlaneGeometry(W, H - 0.1); g.deleteAttribute('uv');
  return g.rotateX(LEAN).translate(0, ...lean(H / 2 + 0.05)).toNonIndexed();
}
/** The winter's snow behind the grate: a wedge from the slope 5 m above it up to two thirds of its height */
function snowGeometry() {
  const top = lean(H * 0.66, 0.25), foot = lean(-0.3, 0.25), up = [-0.15, -5.5], mid = [1.25, -2.2], w = W / 2, p = [];
  const quad = (a, b) => p.push(-w, ...a, w, ...b, w, ...a, -w, ...a, -w, ...b, w, ...b);
  quad(up, mid); quad(mid, top); quad(top, foot);
  for (const s of [-1, 1]) for (const [a, b] of [[up, mid], [mid, top]]) p.push(...(s < 0 ? [s * w, ...foot, s * w, ...b, s * w, ...a] : [s * w, ...foot, s * w, ...a, s * w, ...b]));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
  return g;
}

function material(r, g, b, side = THREE.FrontSide) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0, side });
  // (each stretch of a row weathered a shade of its own)
  m.colorNode = vec3(r, g, b).mul(hash(floor(positionWorld.x.div(4)).add(floor(positionWorld.z.div(4)).mul(57))).mul(0.3).add(0.85));
  return m;
}

const box = (cx, cz, hx, hz, cs, sn, minY, maxY) => {
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: minY, minY, maxY, obb: { cx, cz, hx, hz, cs, sn } };
};
/** What stops whoever runs into them: a box per ~8 m of a work, one per side of a wall (world heights) */
export function barrierColliders(lines = BARRIER_LINES, walls = BARRIER_WALLS, ground = groundHeight) {
  const out = [];
  for (const [kind, ...line] of lines) {
    const h = WORKS[kind].height, deep = h * 0.36;
    for (const [ax, az, bx, bz] of stretches(line, kind === 2 ? 1.7 : 8, kind === 2 ? 0.3 : 0)) {
      const L = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / L, uz = (bz - az) / L, cx = (ax + bx) / 2 + uz * deep, cz = (az + bz) / 2 - ux * deep;
      const ya = ground(ax, az), yb = ground(bx, bz);
      out.push(box(cx, cz, L / 2, deep, ux, -uz, Math.min(ya, yb, ground(cx, cz)) - 0.3, Math.max(ya, yb) + h * 0.62));
    }
  }
  for (const r of walls) for (let i = 0; i < r.length; i += 2) {
    const [ax, az, bx, bz] = [r[i], r[i + 1], r[(i + 2) % r.length], r[(i + 3) % r.length]], L = Math.hypot(bx - ax, bz - az);
    if (L < 0.8) continue;
    const ya = ground(ax, az), yb = ground(bx, bz);
    out.push(box((ax + bx) / 2, (az + bz) / 2, L / 2, 0.15, (bx - ax) / L, -(bz - az) / L, Math.min(ya, yb) - 0.3, Math.max(ya, yb) + WALL));
  }
  return out;
}

function wallMesh() {
  const p = [];
  for (const r of BARRIER_WALLS) {
    const pts = []; for (let i = 0; i < r.length; i += 2) pts.push(new THREE.Vector2(r[i], r[i + 1]));
    if (pts[0].distanceTo(pts[pts.length - 1]) < 0.05) pts.pop();
    if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    const y = pts.map((q) => groundHeight(q.x, q.y)), n = pts.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = pts[i], b = pts[j];
      p.push(a.x, y[i] - 0.8, a.y, a.x, y[i] + WALL, a.y, b.x, y[j] + WALL, b.y, a.x, y[i] - 0.8, a.y, b.x, y[j] + WALL, b.y, b.x, y[j] - 0.8, b.y);
    }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) for (const k of [a, c, b]) p.push(pts[k].x, y[k] + WALL, pts[k].y);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material(0.3, 0.29, 0.26));
  mesh.name = 'Avalanche walls';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** The barriers into `scene`: { group, colliders, stats } */
export function buildAvalancheBarriers(scene) {
  const group = new THREE.Group();
  group.name = 'Avalanche barriers';
  group.userData.terrain = 'absolute';
  // The fields by colour and cell
  const cells = new Map(), tiles = new Map();
  for (const [kind, ...line] of BARRIER_LINES) {
    const work = WORKS[kind];
    for (const f of stretches(line, work.width, work.gap)) {
      const key = `${kind === 0 ? 0 : 1}/${Math.floor(f[0] / CELL)}/${Math.floor(f[1] / CELL)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(fieldMatrix(f, work));
    }
  }
  const near = fieldGeometry(), far = planeGeometry(), snow = snowGeometry();
  const colours = [[0.19, 0.095, 0.06], [0.25, 0.24, 0.215]], works = colours.map((c) => material(...c)), planes = colours.map((c) => material(...c.map((v) => v * 0.8), THREE.DoubleSide));
  const snowMaterial = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(0.8, 0.84, 0.9), roughness: 0.95, metalness: 0 });
  const drifts = new THREE.Group();
  drifts.name = 'Snow at the avalanche barriers';
  group.add(drifts);
  let fields = 0;
  const instanced = (geometry, m, list, into, name) => {
    const mesh = new THREE.InstancedMesh(geometry, m, list.length);
    list.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.name = name; mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    into.add(mesh);
    return mesh;
  };
  // (over the valley, from where all of them are seen, by the tile: the small cells were seventy draws a frame in the town)
  for (const [key, list] of cells) {
    const [colour, i, j] = key.split('/').map(Number), k = `${colour}/${Math.floor((i * CELL) / TILE)}/${Math.floor((j * CELL) / TILE)}`;
    if (!tiles.has(k)) tiles.set(k, { list: [], keys: [] });
    tiles.get(k).list.push(...list); tiles.get(k).keys.push(key);
  }
  for (const [k, { list: all, keys }] of tiles) {
    const colour = Number(k[0]);
    fields += all.length;
    const wide = instanced(far, planes[colour], all, group, 'Avalanche barriers over the valley'), wideSnow = instanced(snow, snowMaterial, all, drifts, 'Snow at the barriers over the valley');
    cullBetween(wide, APART, FAR); cullBetween(wideSnow, APART, FAR / 2);
    for (const key of keys) {
      const list = cells.get(key), whole = instanced(near, works[colour], list, group, 'Avalanche barriers');
      whole.castShadow = true;
      cullBetween(whole, 0, NEAR, wide, APART);
      cullBetween(instanced(far, planes[colour], list, group, 'Avalanche barriers from afar'), NEAR, FAR, wide, APART);
      cullBetween(instanced(snow, snowMaterial, list, drifts, 'Snow at the avalanche barriers'), 0, FAR / 2, wide, APART);
    }
  }
  drifts.visible = isWinter();
  onSeasonChange((on) => { drifts.visible = on; });
  group.add(wallMesh());
  scene.add(group);
  return { group, colliders: barrierColliders(), stats: { fields, cells: cells.size, tiles: tiles.size } };
}
