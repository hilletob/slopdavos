import * as THREE from 'three/webgpu';
import { float, vec2, vec3, color, attribute, texture, time, userData, abs, atan, cos, sin, floor, fract, min, max, clamp, mix, step, smoothstep, length, fwidth } from 'three/tsl';
import { cityUniforms } from './tsl-materials.js';
import { QUALITY } from './quality.js';
import { paintPlate, onPlateArms } from './plates.js';
import { CAB_GLASS, ROW, behindGlass, driverSeen } from './driver-glass.js';
import { clipTriangles, roundedRectProfile } from './bus-joint.js';
import { mirrorsSurround, vehicleMaterial } from './surround-reflections.js';

// js/citaro.js
// The Mercedes-Benz Citaro (C2) of the Verkehrsbetrieb Davos (js/vbd.js), built here: the 12 m bus with three doors and
// the two cars of the articulated one with four. The body is one smooth skin round a plan outline (bowed front, upright
// rear, rounded corners) that leans back over the windscreen, its measures taken off photographs of the VBD's buses set
// square by the wheels and the plate. Extra pieces only where the outline needs them: wheels in open arches, the two
// mirrors, the roof's units. One TSL material paints everything from the position (black glass, doors, white and yellow,
// lamps, joints), so a car is one draw; what differs from bus to bus comes with the mesh (its userData, busData()):
// the fleet number and the plate, the lamps, how far the wheels have rolled.
//
// Along +z, front at +6, rear at -6, the doors at -x, on y = 0. The same material paints the far shape.

export const LENGTH = 12, AXLES = [3.3, -2.614], WHEEL_RADIUS = 0.477;
export const HALF = 1.275, ARCH = 0.585;
const FRONT_SPLIT = 0.92, REAR_SPLIT = 0.955;
/** The doors along z (their middles) and their upper edges; each 1.38 m wide */
export const DOORS = [{ z: 4.76, top: 2.42 }, { z: -0.28, top: 2.7 }, { z: -4.32, top: 2.7 }], DOOR_HALF = 0.69;
/** Where the displays lie (js/bus-signs.js): m across and up; the side's along z */
export const DISPLAY = { front: { w: 1.92, y: 2.76 }, rear: { x: -0.09, w: 1.5, y: 2.82 }, side: { z: 3.1, w: 1.22, y: 2.6 } };
/** The articulated bus cut from the 12 m one: its front car ends at CUT.front (behind its second axle), its rear car
 *  begins at CUT.rear (before its door and axle) */
export const CUT = { front: -4.7, rear: 1.0 };

// SIDE: with the rear door; SIDE_G: the articulated bus's front car, windows in its place
export const PART = { SIDE: 0, SIDE_G: 1, FRONT: 2, REAR: 3, ROOF: 4, DARK: 5, TYRE: 6, RIM: 7, MIRROR: 8, GLASS: 9, POD: 10, WALL: 11, FRAME: 12 };

// ---- The skin -----------------------------------------------------------------------------------------------------------
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Half the body's width at height y (its sides lean in a little over the belt) */
export const halfWidth = (y) => HALF - 0.035 * Math.max(0, Math.min(1, (y - 1.15) / 1.7));
// How far the front stands back at height y: the windscreen leans, the bumper tucks in
const lean = (y) => -0.085 * Math.max(0, y - 1) ** 1.9 - 1.6 * Math.max(0, 0.5 - y) ** 2;
const rearLean = (y) => 0.02 * Math.max(0, y - 1) + 0.9 * Math.max(0, y - 2.6) ** 2 + 0.8 * Math.max(0, 0.5 - y) ** 2;
/** z of the front and of the rear at x, y */
export const frontZ = (x, y) => 5.45 + 0.55 * Math.max(0, 1 - Math.min(1, Math.abs(x) / halfWidth(y)) ** 3.2) ** 0.4545 + lean(y);
export const rearZ = (x, y) => -5.72 - 0.28 * Math.max(0, 1 - Math.min(1, Math.abs(x) / halfWidth(y)) ** 7) ** 0.4 + rearLean(y);
// The columns of the skin (shares of the half width) at the ends; the signs' strips use them too
const FRONT_COLS = [0, 0.2, 0.4, 0.56, 0.68, 0.78, 0.86, FRONT_SPLIT, 0.96, 0.985, 1];
const REAR_COLS = [0, 0.3, 0.6, 0.76, 0.86, 0.92, REAR_SPLIT, 0.98, 0.995, 1];

/** Triangles gathered with a normal a corner, wound to face it */
export function gather() {
  const position = [], normal = [], part = [];
  const tri = (a, b, c, na, nb, nc, id) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-14) return;
    const flip = nx * (na[0] + nb[0] + nc[0]) + ny * (na[1] + nb[1] + nc[1]) + nz * (na[2] + nb[2] + nc[2]) < 0;
    for (const [p, n] of flip ? [[a, na], [c, nc], [b, nb]] : [[a, na], [b, nb], [c, nc]]) { position.push(...p); normal.push(...n); part.push(id); }
  };
  const quad = (a, b, c, d, n, id) => {
    const [na, nb, nc, nd] = Array.isArray(n[0]) ? n : [n, n, n, n];
    tri(a, b, c, na, nb, nc, id); tri(a, c, d, na, nc, nd, id);
  };
  return { position, normal, part, tri, quad };
}

/** What the skin is laid over: its outline at the ends, its upper edge, its axles, the columns along its side, the units on its roof ([from z, to z,
 *  half the width, top]), its mirrors (js/postauto.js has others) */
const CITARO = {
  halfWidth, frontZ, rearZ, axles: AXLES,
  top: (z, car) => 2.86 + (car === 'rear' ? 0 : 0.11 * smooth(4.0, 4.95, z)) + (car === 'front' ? 0 : 0.16 * smooth(-2.9, -3.9, z)),
  along: (far) => (far ? [4.4, -2.9, -3.9] : [4.95, 4.7, 4.45, 4.2, AXLES[0] + ARCH, AXLES[0], AXLES[0] - ARCH, 1.2, -0.4, AXLES[1] + ARCH, AXLES[1], AXLES[1] - ARCH, -3.55, -3.9, -4.8]),
  rows: [0.29, 0.36, 0.5, 0.8, 1.15, 1.6, 2.0, 2.4, 2.66],
  pods: (car) => [...(car !== 'rear' ? [[2.75, 4.75, 0.86, 3.1]] : []), [-2.75, -0.75, 0.8, 3.06]], podFoot: 2.84,
  // (the right one on its long arm out of the front's upper corner, hanging before the front door's edge, the left one short beside the driver's window)
  mirrors: [
    { at: [-1.25, 2.43, 6.13], size: [0.27, 0.56, 0.15], turn: 0.12, arm: [[-1.18, 2.62, 5.42], [-1.29, 2.74, 5.72], [-1.3, 2.79, 5.98], [-1.24, 2.72, 6.13]], thick: 0.085 },
    { at: [1.42, 2.13, 5.56], size: [0.21, 0.48, 0.12], turn: -0.1, arm: [[1.22, 2.43, 5.4], [1.36, 2.42, 5.52], [1.42, 2.36, 5.56]], thick: 0.055 }
  ]
};
/** The body as { position, normal, part }: `car` 'solo' | 'front' | 'rear' (which roof and doors), `far`: the simple one, `shape`: whose */
export function skin(car, far, shape = CITARO) {
  const { halfWidth, frontZ, rearZ, axles: AXLES } = shape;
  const out = gather(), r = 0.1, side = car === 'front' ? PART.SIDE_G : PART.SIDE, top = (z) => shape.top(z, car);
  const crown = (x) => 0.07 * (1 - (x / HALF) ** 2);
  // The plan's columns from the middle of the front along the side to the middle of the rear: z at a height, the share
  // of the width, the face
  const cols = [];
  for (const s of far ? [0, 0.6, FRONT_SPLIT, 1] : FRONT_COLS) cols.push({ s, z: (y) => frontZ(s * halfWidth(y), y), part: s < FRONT_SPLIT ? PART.FRONT : side });
  for (const z of shape.along(far)) cols.push({ s: 1, z: () => z, part: side });
  for (const s of far ? [1, REAR_SPLIT, 0.6, 0] : [...REAR_COLS].reverse()) cols.push({ s, z: (y) => rearZ(s * halfWidth(y), y), part: s <= REAR_SPLIT ? PART.REAR : side });
  const rows = far ? [0.29, 1.15, 2.4] : shape.rows, arcs = far ? [90] : [30, 60, 90];
  // (one half, its other half mirrored)
  const at = (c, y) => { const x = c.s * halfWidth(y), z = c.z(y); return [x, y, z]; };
  const grid = cols.map((c, i) => {
    const line = [], tops = top(c.z(2.75)) + crown(c.s * halfWidth(2.8)) - r;
    const outward = (y) => { // (across the plan: from the outline either side of the point; up: from the lean)
      const a = at(cols[Math.max(0, i - 1)], y), b = at(cols[Math.min(cols.length - 1, i + 1)], y), p = at(c, y);
      if (i === 0) a[0] = -b[0], a[2] = b[2];
      if (i === cols.length - 1) b[0] = -a[0], b[2] = a[2];
      const straight = c.s === 1 && cols[i - 1].s === 1 && cols[i + 1].s === 1;
      let nx = straight ? 1 : -(b[2] - a[2]), nz = straight ? 0 : b[0] - a[0];
      const l = Math.hypot(nx, nz) || 1;
      nx /= l; nz /= l;
      const q = at(c, y + 0.04), o = at(c, y - 0.04), ny = -((q[0] - o[0]) * nx + (q[2] - o[2]) * nz) / 0.08, m = Math.hypot(1, ny);
      return { p, n: [nx / m, ny / m, nz / m] };
    };
    const lift = 0.07 * smooth(-5.0, -5.9, c.z(0.5)); // (the underside rises to the rear bumper)
    for (const y of rows) line.push(outward(y < 0.4 ? y + lift : y));
    const wall = outward(tops), h = Math.hypot(wall.n[0], wall.n[2]), ix = wall.n[0] / h, iz = wall.n[2] / h;
    line.push(wall);
    for (const deg of arcs) {
      const a = deg * Math.PI / 180, k = r * (1 - Math.cos(a));
      line.push({ p: [Math.max(0, wall.p[0] - ix * k), tops + r * Math.sin(a), wall.p[2] - iz * k], n: [ix * Math.cos(a), Math.sin(a), iz * Math.cos(a)] });
    }
    return line;
  });
  const mirrorX = (v) => [-v[0], v[1], v[2]];
  const both = (a, b, c, d, id) => {
    out.quad(a.p, b.p, c.p, d.p, [a.n, b.n, c.n, d.n], id);
    out.quad(...[a, b, c, d].map((v) => mirrorX(v.p)), [a, b, c, d].map((v) => mirrorX(v.n)), id);
  };
  const inArch = (i) => !far && cols[i].s === 1 && cols[i + 1].s === 1 && AXLES.some((z) => Math.abs((cols[i].z(1) + cols[i + 1].z(1)) / 2 - z) < ARCH);
  for (let i = 0; i + 1 < cols.length; i++) {
    const id = cols[i].part;
    for (let j = 0; j + 1 < grid[i].length; j++) {
      if (inArch(i) && rows[j + 1] <= 1.15) continue;
      both(grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1], id);
    }
    // the roof across, a little crowned
    const a = grid[i].at(-1).p, b = grid[i + 1].at(-1).p, n = far ? 1 : 2;
    for (let k = -n; k < n; k++) {
      const pt = (p, q) => { const x = p[0] * q / n; return [x, p[1] + crown(x) - crown(p[0]), p[2]]; }, up = (p, q) => { const x = p[0] * q / n * 0.09; return [x, 1, 0]; };
      out.quad(pt(a, k), pt(b, k), pt(b, k + 1), pt(a, k + 1), [up(a, k), up(b, k), up(b, k + 1), up(a, k + 1)], PART.ROOF);
    }
  }
  const { quad } = out;
  quad([-1.2, 0.34, 5.5], [1.2, 0.34, 5.5], [1.2, 0.34, -5.6], [-1.2, 0.34, -5.6], [0, -1, 0], PART.DARK);
  for (const zc of AXLES) for (const sx of [-1, 1]) {
    if (!far) archAt(out, zc, sx, side);
    wheelAt(out, zc, sx, far);
  }
  // the roof's units: the air conditioning behind the driver, a second one before the tail
  const pod = (z0, z1, w, y1) => {
    const y0 = shape.podFoot, e = far ? 0 : 0.07, ring = (i, y) => [[-w + i, y, z0 + i], [w - i, y, z0 + i], [w - i, y, z1 - i], [-w + i, y, z1 - i]];
    const levels = far ? [ring(0, y0), ring(0, y1)] : [ring(0, y0), ring(0.03, y1 - e), ring(0.03 + e, y1)], n = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
    for (let l = 0; l + 1 < levels.length; l++) for (let k = 0; k < 4; k++) quad(levels[l][k], levels[l][(k + 1) % 4], levels[l + 1][(k + 1) % 4], levels[l + 1][k], l ? n[k].map((v, i) => (i === 1 ? 0.7 : v * 0.7)) : n[k], PART.POD);
    quad(...levels.at(-1), [0, 1, 0], PART.POD);
  };
  for (const p of shape.pods(car)) pod(...p);
  if (car !== 'rear' && !far) mirrors(out, shape.mirrors);
  return out;
}

// A wheel arch in the side's lower wall (between two columns), its lining and the wall behind the wheel
function archAt({ quad }, zc, sx, id) {
  const N = 22, X = sx * HALF, inner = sx * 0.6, pts = [];
  for (let k = 0; k <= N; k++) { const a = (k / N) * Math.PI; pts.push([zc + ARCH * Math.cos(a), WHEEL_RADIUS + 0.57 * Math.sin(a)]); }
  for (let k = 0; k < N; k++) {
    const [z0, y0] = pts[k], [z1, y1] = pts[k + 1], n = (z, y) => { const l = Math.hypot(z - zc, y - WHEEL_RADIUS) || 1; return [0, -(y - WHEEL_RADIUS) / l, -(z - zc) / l]; };
    quad([X, y0, z0], [X, y1, z1], [X, 1.15, z1], [X, 1.15, z0], [sx, 0, 0], id);
    quad([X, y0, z0], [X, y1, z1], [inner, y1, z1], [inner, y0, z0], [n(z0, y0), n(z1, y1), n(z1, y1), n(z0, y0)], PART.DARK);
    quad([inner, y0, z0], [inner, y1, z1], [inner, 0.3, z1], [inner, 0.3, z0], [sx, 0, 0], PART.DARK);
  }
  for (const s of [-1, 1]) quad([X, 0.29, zc + s * ARCH], [X, WHEEL_RADIUS, zc + s * ARCH], [inner, WHEEL_RADIUS, zc + s * ARCH], [inner, 0.29, zc + s * ARCH], [0, 0, -s], PART.DARK);
}

function wheelAt({ tri, quad }, zc, sx, far) {
  const N = far ? 10 : 34, R = WHEEL_RADIUS, x = (v) => sx * v;
  // rings from the inside round the tread to the hub: [x, radius, normal out, normal up, part]
  const rings = far ? [[1.0, R], [1.285, R], [1.285, 0.3], [1.285, 0]] : [[0.92, R], [1.195, R], [1.23, R - 0.035], [1.225, 0.31], [1.17, 0.285], [1.19, 0.12], [1.215, 0.09], [1.215, 0]];
  const ids = far ? [PART.TYRE, PART.TYRE, PART.RIM] : [PART.TYRE, PART.TYRE, PART.TYRE, PART.RIM, PART.RIM, PART.RIM, PART.RIM];
  for (let k = 0; k < N; k++) {
    const a = (k / N) * 2 * Math.PI, b = ((k + 1) / N) * 2 * Math.PI, p = ([X, rr], t) => [x(X), R + rr * Math.sin(t), zc + rr * Math.cos(t)];
    for (let i = 0; i + 1 < rings.length; i++) {
      const dx = rings[i + 1][0] - rings[i][0], dr = rings[i + 1][1] - rings[i][1], l = Math.hypot(dx, dr), nx = -dr / l, nr = dx / l;
      const n = (t) => [sx * nx, nr * Math.sin(t), nr * Math.cos(t)];
      if (rings[i + 1][1]) quad(p(rings[i], a), p(rings[i], b), p(rings[i + 1], b), p(rings[i + 1], a), [n(a), n(b), n(b), n(a)], ids[i]);
      else tri(p(rings[i], a), p(rings[i], b), p(rings[i + 1], a), n(a), n(b), n(a), ids[i]);
    }
  }
}

// The mirrors: { at, size, turn, arm: its points, thick }
function mirrors({ tri, quad }, list) {
  // a housing: a box with its edges taken off, its glass towards the back
  const housing = (cx, cy, cz, w, h, d, turn) => {
    const c = Math.cos(turn), s = Math.sin(turn), at = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c], dir = (x, y, z) => [x * c + z * s, y, -x * s + z * c];
    const outline = [], e = 0.06;
    for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (const da of [0, 45, 90]) {
      const a = (a0 + da) * Math.PI / 180;
      outline.push([sx * (w / 2 - e) + e * Math.cos(a), sy * (h / 2 - e) + e * Math.sin(a), Math.cos(a), Math.sin(a)]);
    }
    const layers = [[-d / 2, 1, 0], [d * 0.15, 1, 0.3], [d / 2, 0.72, 1]];
    for (let k = 0; k < outline.length; k++) {
      const a = outline[k], b = outline[(k + 1) % outline.length];
      for (let l = 0; l < 2; l++) {
        const [z0, s0, f0] = layers[l], [z1, s1, f1] = layers[l + 1];
        quad(at(a[0] * s0, a[1] * s0, z0), at(b[0] * s0, b[1] * s0, z0), at(b[0] * s1, b[1] * s1, z1), at(a[0] * s1, a[1] * s1, z1), [dir(a[2], a[3], f0), dir(b[2], b[3], f0), dir(b[2], b[3], f1), dir(a[2], a[3], f1)], PART.MIRROR);
      }
      tri(at(0, 0, d / 2), at(a[0] * 0.72, a[1] * 0.72, d / 2), at(b[0] * 0.72, b[1] * 0.72, d / 2), dir(0, 0, 1), dir(0, 0, 1), dir(0, 0, 1), PART.MIRROR);
      tri(at(0, 0, -d / 2), at(a[0], a[1], -d / 2), at(b[0], b[1], -d / 2), dir(0, 0, -1), dir(0, 0, -1), dir(0, 0, -1), PART.GLASS);
    }
  };
  // an arm: a square bar through its points
  const arm = (pts, w) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]], d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      const u = new THREE.Vector3(0, 1, 0).addScaledVector(d, -d.y).normalize(), v = new THREE.Vector3().crossVectors(d, u);
      const at = (p, j) => [0, 1, 2].map((k) => p[k] + (u.getComponent(k) * [1, 1, -1, -1][j] + v.getComponent(k) * [1, -1, -1, 1][j]) * w / 2);
      for (let j = 0; j < 4; j++) quad(at(a, j), at(b, j), at(b, (j + 1) % 4), at(a, (j + 1) % 4), [[u.x, u.y, u.z], [-v.x, -v.y, -v.z], [-u.x, -u.y, -u.z], [v.x, v.y, v.z]][j], PART.MIRROR);
    }
  };
  for (const m of list) { housing(...m.at, ...m.size, m.turn); arm(m.arm, m.thick); }
}

// ---- The cars ----------------------------------------------------------------------------------------------------------
/** A geometry of the parts, moved `shift` along z; the paint goes by where a vertex was before (`bodyAt`: part, z) */
export function toGeometry({ position, normal, part }, shift = 0) {
  const n = part.length, bodyAt = new Float32Array(n * 2), g = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) { bodyAt[i * 2] = part[i]; bodyAt[i * 2 + 1] = position[i * 3 + 2]; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('bodyAt', new THREE.BufferAttribute(bodyAt, 2));
  if (shift) g.translate(0, 0, shift);
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

/** One of the articulated bus's cars: cut cleanly at its joint (js/bus-joint.js) and closed there by an end wall in the
 *  livery inside a dark frame; centred along z. `profile`: the bellows' cross-section, inside the frame. */
function section(car) {
  const front = car === 'front', cut = front ? CUT.front : CUT.rear, sign = front ? 1 : -1, nz = -sign; // (the wall faces out of the car)
  const y0 = 0.29, y1 = 2.9, hw = HALF - 0.01;
  const outer = roundedRectProfile(hw - 0.015, y0, y1 - 0.02, 0.16, 0.06, 5), inner = roundedRectProfile(hw - 0.13, y0 + 0.1, y1 - 0.13, 0.14, 0.04, 5);
  const end = gather(), wallZ = cut, frameZ = cut + nz * 0.035, n = [0, 0, nz];
  outer.forEach((a, k) => {
    const b = outer[(k + 1) % outer.length], ia = inner[k], ib = inner[(k + 1) % inner.length];
    end.tri([0, (y0 + y1) / 2, wallZ], [...a, wallZ], [...b, wallZ], n, n, n, PART.WALL);
    end.quad([...a, frameZ], [...b, frameZ], [...ib, frameZ], [...ia, frameZ], n, PART.FRAME);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, out = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l, 0];
    end.quad([...a, wallZ], [...b, wallZ], [...b, frameZ], [...a, frameZ], out, PART.FRAME);
  });
  const ends = front ? [cut, LENGTH / 2] : [-LENGTH / 2, cut], shift = -(ends[0] + ends[1]) / 2, len = ends[1] - ends[0];
  const make = (far) => {
    const s = skin(car, far), c = clipTriangles(new Float32Array(s.position), new Float32Array(s.normal), new Float32Array(s.part), cut, sign);
    return toGeometry({ position: [...c.position, ...end.position], normal: [...c.normal, ...end.normal], part: [...c.part, ...end.part] }, shift);
  };
  return { geometry: make(false), far: make(true), len, front: len / 2, shift, profile: roundedRectProfile(hw - 0.08, y0 + 0.05, y1 - 0.08, 0.14, 0.05, 4) };
}

/** The bus's bodies: the 12 m one { geometry, far }, the articulated one's frontCar and rearCar { geometry, far, len,
 *  front, shift, profile } (rearCar.arm: its axle behind its front wall, m) */
export function buildCitaro() {
  const frontCar = section('front'), rearCar = section('rear');
  rearCar.arm = CUT.rear - AXLES[1];
  return { geometry: toGeometry(skin('solo', false)), far: toGeometry(skin('solo', true)), frontCar, rearCar };
}

/** What a bus's meshes carry as userData for the paint: `bus` (plate, fleet number, the wheels' roll in rad), `lamps`
 *  (brake, left, right: 1 blinking, 2 lit as it is; w: 1 the lights on, 2 more reversing) */
export const busData = (plate, number) => ({ bus: new THREE.Vector4(plate, number, 0, 0), lamps: new THREE.Vector4(0, 0, 0, 1) });

// ---- The decals --------------------------------------------------------------------------------------------------------
// One small atlas (px, from the top): the logo of the Gemeinde Davos, the resort's
// "DAVOS" with its triangle, CITARO, the fleet numbers and the buses' plates (js/plates.js).
export const FLEET_PLATES = 14;
const ATLAS = { w: 1024, h: 512, town: [0, 0, 480, 132], davos: [488, 0, 330, 90], citaro: [488, 94, 240, 40],
  number: { y: 136, w: 64, h: 60, cols: 16 }, rear: { y: 200, w: 256, h: 52, cols: 4, used: 236 }, front: { y: 410, w: 146, h: 39, cols: 7 } };
/** The buses' plates: numbers of their own from Graubünden */
export const busPlates = () => Array.from({ length: FLEET_PLATES }, (_, i) => ({ kind: 'ch', canton: 'GR', number: String(21847 + ((i * 7919) % 71993)) }));
let decals = null;
function decalTexture() {
  if (decals || typeof document === 'undefined') return decals;
  const scale = Math.max(0.5, QUALITY.atlasScale), c = document.createElement('canvas');
  c.width = ATLAS.w * scale; c.height = ATLAS.h * scale;
  const ctx = c.getContext('2d');
  const sans = '"Helvetica Neue", Helvetica, Inter, Arial, sans-serif';
  const word = (text, font, x, y, width, colour) => {
    ctx.font = font; ctx.fillStyle = colour;
    const w = ctx.measureText(text).width;
    ctx.save(); ctx.translate(x, y); ctx.scale(width / w, 1); ctx.fillText(text, 0, 0); ctx.restore();
  };
  const draw = () => {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, ATLAS.w, ATLAS.h);
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    // (the municipality's square: the arms' cross, a white one quartering blue and yellow, a line of either colour in it)
    const B = '#1f66b8', Y = '#f3c51f';
    for (const [x, y, w, h, col] of [[8, 8, 44, 44, B], [80, 8, 44, 44, Y], [8, 80, 44, 44, Y], [80, 80, 44, 44, B],
      [58, 8, 7, 52, Y], [68, 8, 7, 44, B], [8, 68, 52, 7, B], [8, 58, 44, 7, Y], [58, 80, 7, 44, B], [68, 72, 7, 52, Y], [80, 58, 44, 7, B], [72, 68, 52, 7, Y]]) { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); }
    word('GEMEINDE', `400 26px ${sans}`, 142, 34, 150, '#3f4347');
    word('DAVOS', `400 70px ${sans}`, 139, 94, 325, '#33373b');
    word('VERKEHRSBETRIEB', `400 25px ${sans}`, 142, 124, 320, '#3f4347');
    // the resort's: a blue triangle with a yellow flank
    const T = ATLAS.davos[0];
    ctx.fillStyle = '#f3c11b'; ctx.beginPath(); ctx.moveTo(T + 4, 84); ctx.lineTo(T + 44, 6); ctx.lineTo(T + 60, 36); ctx.lineTo(T + 34, 84); ctx.fill();
    ctx.fillStyle = '#1f4f9f'; ctx.beginPath(); ctx.moveTo(T + 42, 84); ctx.lineTo(T + 66, 38); ctx.lineTo(T + 92, 84); ctx.fill();
    word('DAVOS', `700 62px ${sans}`, T + 102, 82, 222, '#1f4f9f');
    // CITARO in its wide, slanting capitals
    ctx.save(); ctx.transform(1, 0, -0.2, 1, 0, 0);
    word('CITARO', `700 40px ${sans}`, ATLAS.citaro[0] + 34, ATLAS.citaro[1] + 34, 200, '#ffffff');
    ctx.restore();
    const N = ATLAS.number;
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = `500 58px ${sans}`;
    for (let i = 0; i < N.cols; i++) {
      ctx.save(); ctx.translate(i * N.w + N.w / 2, N.y + 51); ctx.scale(i > 9 ? 0.88 : 1, 1); ctx.fillText(String(i), 0, 0); ctx.restore();
    }
    ctx.textAlign = 'left';
    busPlates().forEach((p, i) => {
      const R = ATLAS.rear, F = ATLAS.front;
      paintPlate(ctx, p, (i % R.cols) * R.w, R.y + Math.floor(i / R.cols) * R.h, R.used, R.h, true);
      paintPlate(ctx, p, (i % F.cols) * F.w, F.y + Math.floor(i / F.cols) * F.h, F.w, F.h, false);
    });
  };
  draw();
  decals = new THREE.CanvasTexture(c);
  decals.colorSpace = THREE.SRGBColorSpace;
  decals.anisotropy = 8;
  onPlateArms(() => { draw(); decals.needsUpdate = true; });
  return decals;
}

// ---- Material ----------------------------------------------------------------------------------------------------------
const cov = (d) => { const w = max(fwidth(d), 0.0008); return smoothstep(w, w.negate(), d); };
const line = (d, half) => cov(abs(d).sub(half));
const rect = (u, v, hw, hh, r = 0.01) => {
  const qx = abs(u).sub(hw - r), qy = abs(v).sub(hh - r);
  return length(max(vec2(qx, qy), 0.0)).add(min(max(qx, qy), 0.0)).sub(r);
};
const segment = (u, v, [ax, ay], [bx, by]) => {
  const dx = bx - ax, dy = by - ay, pu = u.sub(ax), pv = v.sub(ay), h = clamp(pu.mul(dx).add(pv.mul(dy)).div(dx * dx + dy * dy), 0.0, 1.0);
  return length(vec2(pu.sub(h.mul(dx)), pv.sub(h.mul(dy))));
};
const path = (u, v, pts) => pts.slice(1).reduce((d, p, i) => { const s = segment(u, v, pts[i], p); return d ? min(d, s) : s; }, null);
// Eased and straight ramps from a to b (either way round), a curve through points, a convex outline (anticlockwise)
const ramp = (a, b, v) => clamp(v.sub(a).div(b - a), 0.0, 1.0);
const ease = (a, b, v) => { const t = ramp(a, b, v); return t.mul(t).mul(t.mul(-2).add(3)); };
const curve = (v, pts, f = ramp) => pts.slice(1).reduce((y, [x, h], i) => y.add(f(pts[i][0], x, v).mul(h - pts[i][1])), float(pts[0][1]));
const convex = (u, v, pts) => pts.reduce((d, [ax, ay], i) => {
  const [bx, by] = pts[(i + 1) % pts.length], l = Math.hypot(bx - ax, by - ay), s = u.sub(ax).mul((by - ay) / l).sub(v.sub(ay).mul((bx - ax) / l));
  return d ? max(d, s) : s;
}, null);
// Two edges meeting in a corner of radius r
const corner = (a, b, r) => length(max(vec2(a.add(r), b.add(r)), 0.0)).add(min(max(a, b).add(r), 0.0)).sub(r);

const YELLOW_TOP = 0.84, BAND_TOP = 2.8;
let material = null;
/** The one material of all the buses, near and far (see above) */
export function createCitaroMaterial() {
  if (material) return material;
  const one = float(1), p = attribute('position', 'vec3'), at = attribute('bodyAt', 'vec2'), partId = at.x, z = at.y, x = p.x, y = p.y, ax = abs(x);
  const data = userData('bus', 'vec4'), lampState = userData('lamps', 'vec4');
  const isPart = (id) => step(abs(partId.sub(id)), 0.25);
  const isLong = isPart(PART.SIDE_G), isSide = isPart(PART.SIDE).add(isLong), isFront = isPart(PART.FRONT), isRear = isPart(PART.REAR), isRoof = isPart(PART.ROOF), isPod = isPart(PART.POD);
  const isDark = isPart(PART.DARK).add(isPart(PART.FRAME)), isTyre = isPart(PART.TYRE), isRim = isPart(PART.RIM), isMirror = isPart(PART.MIRROR), isGlass = isPart(PART.GLASS), isWall = isPart(PART.WALL);
  const left = step(0, x), right = one.sub(left), below = (edge) => cov(y.sub(edge)), over = (edge) => cov(edge.sub ? edge.sub(y) : float(edge).sub(y));
  // (the skin's own lean, as lean() above)
  const back = max(y.sub(1), 0.0001).pow(1.9).mul(-0.085);

  // ---- The sides -------------------------------------------------------------------------------------------------------
  // The black band's lower edge: level, swelling over the wheels, down to the front (on the left behind the axle's far
  // side, on the right to the door), and rising to the tail
  const swell = ease(-1.86, -2.4, z).mul(one.sub(ease(-2.98, -3.6, z))).add(ease(2.34, 2.88, z)).mul(0.13);
  const leftFall = ease(3.2, 4.6, z).mul(0.08).add(ease(4.45, 4.9, z).mul(0.2)), rightFall = ease(3.2, 4.05, z).mul(0.27).sub(ease(4.5, 5.0, z).mul(0.05));
  const tail = one.sub(isLong).mul(mix(ramp(-5.03, -5.8, z).mul(0.11).add(ease(-4.0, -4.6, z).mul(0.13)), ramp(-3.55, -5.78, z).mul(0.21), left));
  const sill = swell.sub(mix(rightFall, leftFall, left)).add(tail).add(1.15);
  const ahead = z.sub(back.add(5.7)), behind = z.negate().sub(5.78);
  const band = cov(max(corner(ahead, y.sub(BAND_TOP), 0.3), max(corner(ahead, sill.sub(y), 0.07), max(corner(behind, y.sub(BAND_TOP), 0.05), corner(behind, sill.sub(y), 0.04))))).mul(below(BAND_TOP)).mul(over(sill)).mul(isSide);
  // its panes, a shade off the black round them: joints, the tilting windows, the louvres of the engine's bay
  const joints = [2.3, 0.62, -1.2, -1.95, -3.45].reduce((d, at) => min(d, abs(z.sub(at))), abs(z.sub(3.98)));
  const jointLine = cov(joints.sub(0.005)).mul(below(2.42)).add(line(y.sub(2.42), 0.004).mul(step(z, 5.4))).min(1);
  const tilt = [[3.13, 0.68], [1.45, 0.7], [-2.75, 0.6]].map(([c, w]) => line(rect(z.sub(c), y.sub(2.19), w, 0.11, 0.05), 0.004)).reduce((d, e) => max(d, e));
  const louvres = cov(rect(z.add(5.08), y.sub(1.95), 0.54, 0.4, 0.02)).mul(left).mul(one.sub(isLong)).mul(smoothstep(0.35, 0.65, abs(fract(y.div(0.075)).sub(0.5)).mul(2)));
  const sideDisplay = cov(rect(z.sub(DISPLAY.side.z), y.sub(DISPLAY.side.y), DISPLAY.side.w / 2 + 0.03, 0.125, 0.01)).mul(right);
  const paneFace = band.mul(one.sub(max(jointLine, tilt)));

  // The doors: two leaves of black glass each, the middle and the rear one with white strips outside and on top, a bright
  // sill; the front one with a light line at its foot
  let door = float(0), white = float(0), leaf = float(0), glassLeaf = float(0), sillStrip = float(0), footLine = float(0), knobs = float(0), blueKnob = float(0);
  DOORS.forEach(({ z: c, top }, i) => {
    const u = z.sub(c), on = i === 2 ? right.mul(one.sub(isLong)) : right, mid = (top + 0.34) / 2, h = (top - 0.34) / 2;
    door = max(door, cov(rect(u, y.sub(mid), DOOR_HALF, h, 0.02)).mul(on));
    const v = abs(u), leafD = rect(v.sub(0.345), y.sub(mid), 0.3, h - 0.035, 0.015), inner = rect(v.sub(i ? 0.29 : 0.345), y.sub(i ? mid - 0.06 : mid), i ? 0.235 : 0.27, h - (i ? 0.095 : 0.07), 0.015);
    leaf = max(leaf, cov(leafD).mul(on));
    glassLeaf = max(glassLeaf, cov(inner).mul(on));
    if (i) white = max(white, cov(leafD).mul(one.sub(cov(inner))).mul(step(0.075, v)).mul(step(0.42, y)).mul(on));
    else footLine = cov(rect(v.sub(0.345), y.sub(0.475), 0.29, 0.016, 0.004)).mul(on);
    sillStrip = max(sillStrip, cov(rect(u, y.sub(0.322), DOOR_HALF, 0.02, 0.004)).mul(on));
    if (i) knobs = max(knobs, cov(length(vec2(u.add(0.2), y.sub(1.07))).sub(0.042)).mul(on));
    if (i === 1) blueKnob = cov(length(vec2(u.add(0.22), y.sub(0.86))).sub(0.042)).mul(on);
  });
  door = door.mul(isSide);
  // (handrails behind the front door's glass)
  const rails = line(path(abs(z.sub(DOORS[0].z)).sub(0.345), y, [[-0.22, 1.27], [-0.1, 1.265], [0.02, 1.22], [0.11, 1.13], [0.16, 1.01], [0.175, 0.86]]), 0.011).mul(right);
  const outsideDoor = isSide.mul(one.sub(door));
  // Buttons and labels beside the doors, side lamps and reflectors, joints of the panels
  const beside = (c) => min(abs(z.sub(c)), 9);
  const label = cov(max(min(beside(3.87), min(beside(0.62), beside(-3.42))).sub(0.055), abs(y.sub(1.42)).sub(0.05))).mul(right).mul(band);
  const button = cov(length(vec2(min(abs(z.sub(3.72)), min(abs(z.sub(0.77)), abs(z.add(3.27)))), y.sub(1.42))).sub(0.034)).mul(right).mul(band);
  const reflector = cov(max(min(min(abs(z.sub(1.15)), abs(z.add(1.2))), abs(z.add(3.4))).sub(0.05), abs(y.sub(0.46)).sub(0.017))).mul(outsideDoor);
  const wing = cov(rect(z.sub(3.965), y.sub(0.66), 0.055, 0.03, 0.012)).mul(outsideDoor);
  const tailMark = cov(rect(z.add(5.66), y.sub(0.63), 0.022, 0.045, 0.02)).mul(isSide);
  const seams = max(line(min(min(abs(z.sub(2.36)), abs(z.add(1.78))), min(abs(z.add(3.44)), abs(z.sub(5.52)))), 0.0035).mul(below(sill)), line(z.add(5.715), 0.004).mul(below(1.4))).mul(outsideDoor);

  // ---- The front -------------------------------------------------------------------------------------------------------
  // One black pane, its foot dipping round the wipers' roots, the display behind its top
  const paneFoot = curve(ax, [[0, 1.0], [0.52, 1.0], [0.62, 0.955], [0.76, 0.955], [0.9, 1.02], [1.03, 1.13]]);
  const paneSide = ax.sub(curve(y, [[1.0, 1.0], [2.0, 1.035], [2.9, 1.065]]));
  const pane = cov(corner(paneSide, paneFoot.sub(y), 0.04)).mul(isFront);
  const screen = cov(rect(x, y.sub(1.87), 0.985, 0.68, 0.06)).mul(isFront);
  const wipers = max(line(min(segment(x, y, [-0.78, 1.06], [0.02, 1.33]), segment(x, y, [0.86, 1.05], [0.14, 1.33])), 0.012), line(min(segment(x, y, [-0.62, 1.2], [0.42, 1.27]), segment(x, y, [0.62, 1.22], [-0.1, 1.4])), 0.006)).mul(isFront);
  const markers = cov(rect(ax.sub(0.93), y.sub(2.965), 0.045, 0.013, 0.006)).mul(isFront);
  // the headlamps, clear glass from the corners inwards; the yellow bumper under them, up at the corners
  const lamp = convex(ax, y, [[1.135, 0.7], [1.12, 0.795], [0.96, 0.79], [0.74, 0.675], [0.6, 0.53], [0.7, 0.522], [0.98, 0.55]]);
  const lampGlass = cov(lamp).mul(isFront), lampRim = line(lamp, 0.005).mul(isFront);
  const lens = length(vec2(ax.sub(0.93), y.sub(0.665))), lensRing = line(lens.sub(0.066), 0.016).add(line(lens.sub(0.108), 0.003)).min(1), lensEye = cov(lens.sub(0.045));
  const second = cov(rect(ax.sub(0.79), y.sub(0.615), 0.045, 0.032, 0.02)), strip = cov(segment(ax, y, [0.7, 0.553], [0.83, 0.562]).sub(0.015)), turn = cov(rect(ax.sub(1.065), y.sub(0.735), 0.04, 0.035, 0.015));
  const frontYellow = below(curve(ax, [[0, 0.53], [0.3, 0.552], [0.62, 0.63], [1.0, 0.8], [1.14, 0.82], [1.2, YELLOW_TOP]]));
  const fog = cov(rect(ax.sub(0.79), y.sub(0.445), 0.048, 0.03, 0.028)).mul(isFront);
  const frontLines = max(line(path(ax, y, [[0.615, 0.52], [0.575, 0.42], [0.555, 0.28]]), 0.004), line(path(ax, y, [[0.33, 0.3], [0.27, 0.465], [0, 0.472]]), 0.004).mul(0.5)).mul(isFront);
  const crease = line(y.sub(curve(ax, [[0, 0.735], [0.56, 0.755], [0.62, 0.8]])), 0.004).mul(cov(ax.sub(0.6))).mul(isFront);
  const flap = line(path(ax, y, [[1.0, 1.08], [0.99, 0.95], [0.965, 0.8]]), 0.003).mul(isFront);

  // ---- The rear --------------------------------------------------------------------------------------------------------
  // The black pane with the display band across its whole top, a joint under it, its foot with the two notches
  const rearFoot = curve(ax, [[0, 1.68], [0.5, 1.695], [0.59, 1.635], [0.72, 1.635], [0.88, 1.70], [0.96, 1.80]]);
  const rearPane = cov(corner(ax.sub(curve(y, [[1.72, 0.935], [1.95, 0.985], [2.35, 1.035], [2.65, 1.055]])), rearFoot.sub(y), 0.05)).mul(isRear);
  const rearJoint = max(line(y.sub(2.665), 0.005), line(x.sub(0.3), 0.004).mul(below(2.665)).mul(0.6)).mul(rearPane);
  const reflectors = cov(rect(ax.sub(0.955), y.sub(2.82), 0.05, 0.055, 0.006)).mul(isRear);
  // the tailgate's joint round the white
  const gate = line(path(ax, y, [[0.95, 1.705], [1.04, 1.70], [1.082, 1.66], [1.06, 1.2], [1.045, 0.75], [0.85, 0.735], [0.56, 0.665], [0, 0.65]]), 0.0045).mul(isRear);
  const rearYellow = below(curve(ax, [[0, 0.65], [0.56, 0.665], [0.85, 0.735], [1.05, 0.75], [1.13, 0.78], [1.22, 0.9]]));
  const rearLines = max(line(path(ax, y, [[1.05, 0.74], [1.0, 0.58], [0.86, 0.49], [0.8, 0.34]]), 0.0045), line(path(ax, y, [[0.47, 0.66], [0.4, 0.525], [0, 0.515]]), 0.005).mul(0.5)).mul(isRear);
  // the tail lamps, tall, round the corners (`round`: along the skin from the gate's edge to the side)
  const round = ax.sub(1.055).add(z.add(5.975)), corners = isRear.add(isSide.mul(step(z, -5.6)));
  const lampFoot = ease(0.08, 0.36, round).mul(0.13).add(0.765), lampTop = float(1.47).sub(ease(0.2, 0.36, round).mul(0.12));
  const tailD = max(corner(abs(round.sub(0.175)).sub(0.185), y.sub(lampTop), 0.05), lampFoot.sub(y));
  const tailLamp = cov(tailD).mul(corners).mul(step(ax, HALF + 0.01)).mul(step(1.0, ax));
  const tailRim = line(tailD, 0.006).mul(corners).mul(step(1.0, ax));
  const block = (v, h, w = 0.06, u = 0.12) => cov(rect(round.sub(u), y.sub(v), w, h, 0.006));
  const turnBlocks = max(max(block(1.268, 0.017), block(1.24, 0.02, 0.028, 0.088)), max(block(1.13, 0.017), block(1.158, 0.02, 0.028, 0.088))).mul(tailLamp), reverseBlock = block(0.95, 0.042, 0.05, 0.11).mul(tailLamp);
  // (its brighter red: the light guides at either edge, the bars between the blocks)
  const guides = max(max(line(round.sub(0.035), 0.016), line(round.sub(0.275), 0.012)), max(max(block(1.375, 0.02), block(1.335, 0.006)), max(block(1.062, 0.007), max(block(1.025, 0.011), block(0.84, 0.025, 0.08))))).mul(tailLamp);

  // ---- Decals and plates (one look into the atlas: each in its place, clear of the others) -------------------------------
  const own = (cell, u, v, hw, hh) => { // (the cell's picture on 2 hw by 2 hh m, u and v from its middle)
    const s = clamp(u.div(hw * 2).add(0.5), 0.002, 0.998), t = clamp(v.div(hh * 2).add(0.5), 0.01, 0.99);
    const [cx, cy, cw, ch] = cell;
    return { uv: vec2(float(cx).add(s.mul(cw)).div(ATLAS.w), one.sub(float(cy).add(one.sub(t).mul(ch)).div(ATLAS.h))), hit: cov(max(abs(u).sub(hw), abs(v).sub(hh))), near: step(abs(u), hw + 0.03).mul(step(abs(v), hh + 0.03)) };
  };
  const { number: N, rear: R, front: F } = ATLAS;
  const grid = (i, g, w) => { const row = floor(i.div(g.cols).add(0.001)); return [i.sub(row.mul(g.cols)).mul(g.w), row.mul(g.h).add(g.y), w || g.w, g.h]; };
  const numberCell = [data.y.mul(N.w), N.y, N.w, N.h], along = mix(z, z.negate(), left);
  const list = [
    [own(ATLAS.town, along.sub(mix(1.35, -1.38, left)), y.sub(0.99), 0.36, 0.1), isSide, 1],
    [own(numberCell, along.sub(mix(5.58, -5.42, left)), y.sub(0.965), 0.064, 0.06), isSide, 2],
    [own(ATLAS.town, x.add(0.4), y.sub(0.862), 0.21, 0.058), isFront, 1],
    [own(ATLAS.davos, x.sub(0.41), y.sub(0.858), 0.185, 0.05), isFront, 1],
    [own(ATLAS.citaro, x.sub(0.38), y.sub(0.69), 0.12, 0.02), isFront, 4],
    [own(grid(data.x, F), x, y.sub(0.4), 0.15, 0.04), isFront, 1],
    [own(grid(data.x, R, R.used), x.negate(), y.sub(0.597), 0.25, 0.055), isRear, 1],
    [own(numberCell, x.negate().sub(0.79), y.sub(2.82), 0.085, 0.08), isRear, 3],
    [own(ATLAS.citaro, x.negate().add(0.67), y.sub(1.765), 0.21, 0.035), isRear, 4]
  ];
  let spot = vec2(0.999, 0.999), show = float(0), ink = float(0);
  for (const [d, face, kind] of list) { const on = d.near.mul(face); spot = mix(spot, d.uv, on); show = max(show, d.hit.mul(face)); ink = mix(ink, float(kind), on); }
  const decal = texture(decalTexture() || new THREE.Texture(), spot), shown = decal.a.mul(show);
  const inkIs = (k) => step(abs(ink.sub(k)), 0.25);
  const decalColour = mix(mix(mix(decal.rgb, color(0x101214), inkIs(2)), color(0xf2f3f3), inkIs(3)), mix(color(0x6a6f74), color(0xa9adb0), isRear), inkIs(4));

  // ---- Colour ----------------------------------------------------------------------------------------------------------
  const whitePaint = color(0xeef0ef), yellow = color(0xf6b800), black = color(0x050607), glass = color(0x12181c), jointCol = color(0x303538);
  let col = mix(whitePaint, yellow, max(max(below(YELLOW_TOP).mul(isSide.add(isWall)), frontYellow.mul(isFront)), rearYellow.mul(isRear)));
  col = mix(col, yellow, rearYellow.mul(isSide).mul(step(z, -5.715)).mul(below(0.9)));
  col = mix(col, color(0x8a8e90), max(max(seams, flap), crease.mul(0.5)));
  col = mix(col, color(0x7a6200), max(rearLines, frontLines).mul(0.75));
  col = mix(col, color(0x4a4d50), gate);
  // the black glass
  col = mix(col, black, max(band, max(pane, rearPane)));
  col = mix(col, glass, paneFace.mul(below(2.42)).mul(0.8));
  // (the driver, behind the windscreen and the window beside them; an articulated bus's rear car does not reach as far)
  const driver = driverSeen({ at: vec3(x, y, z), eye: [0.72, 1.98, 4.38], row: ROW.chauffeur, board: 0.42 });
  col = behindGlass(col, driver, paneFace.mul(below(2.42)).mul(left).mul(step(3.2, z)).mul(step(0.5, lampState.w)), CAB_GLASS);
  col = mix(col, behindGlass(mix(color(0x10171b), color(0x1c262c), smoothstep(1.2, 2.4, y)), driver, step(0.5, lampState.w), CAB_GLASS), screen);
  col = mix(col, jointCol, max(max(jointLine, tilt).mul(band), max(louvres.mul(band), rearJoint)));
  col = mix(col, color(0x0b0d0f), max(sideDisplay.mul(band), wipers));
  // the doors
  col = mix(col, color(0x34383b), door);
  col = mix(col, color(0x0a0b0d), leaf.mul(door));
  col = mix(col, color(0x0c1013), glassLeaf.mul(door));
  col = mix(col, color(0x6d7478), rails.mul(glassLeaf).mul(door).mul(0.55));
  col = mix(col, color(0xe9ebea), max(white, footLine).mul(door));
  col = mix(col, color(0xb6babc), sillStrip.mul(isSide));
  col = mix(col, color(0xc4161c), knobs.mul(door));
  col = mix(col, color(0x1f6fc4), blueKnob.mul(door));
  col = mix(col, color(0x1f9a5a), label);
  col = mix(col, color(0xe0701a), max(button, max(reflector, wing)));
  col = mix(col, color(0x9c1518), tailMark);
  // the lamps
  const clear = mix(color(0x9aa3a9), color(0xdfe5e8), smoothstep(0.2, 0.8, fract(ax.mul(9).add(y.mul(14)))));
  col = mix(col, clear.mul(0.8), lampGlass);
  col = mix(col, color(0x2b3034), max(lampRim, lensRing.mul(lampGlass)));
  col = mix(col, color(0xeef2f4), max(max(lensEye, second), strip).mul(lampGlass));
  col = mix(col, color(0x24272a), fog);
  col = mix(col, color(0xe8ecee), markers);
  col = mix(col, color(0xb9a9ab), reflectors);
  col = mix(col, mix(color(0x7c070c), color(0xd0141a), guides), tailLamp);
  col = mix(col, color(0xc9c3c3), max(turnBlocks, reverseBlock));
  col = mix(col, color(0x2a0506), tailRim);
  col = mix(col, decalColour, shown);
  // the roof, its units, the wheels, the rest
  const lids = cov(min(length(vec2(x, z.sub(3.3))), min(length(vec2(x, z.sub(4.2))), min(length(vec2(x, z.add(1.25))), length(vec2(x, z.add(2.25)))))).sub(0.27)).mul(step(3.0, y)).mul(isPod);
  col = mix(col, color(0xe3e6e6), isRoof.add(isPod));
  col = mix(col, color(0x3a3e41), lids);
  col = mix(col, color(0x0a0b0c), isDark);
  const axle = z.sub(mix(float(AXLES[1]), float(AXLES[0]), step(0.3, z))), wy = y.sub(WHEEL_RADIUS), wr = length(vec2(axle, wy));
  const turnBy = fract(atan(wy, axle).add(data.z).div(2 * Math.PI)), hole = fract(turnBy.mul(10)).sub(0.5).mul(2 * Math.PI / 10), nut = fract(turnBy.mul(10).add(0.5)).sub(0.5).mul(2 * Math.PI / 10);
  const holes = cov(rect(wr.mul(cos(hole)).sub(0.232), wr.mul(sin(hole)), 0.027, 0.036, 0.02)), nuts = cov(length(vec2(wr.mul(cos(nut)).sub(0.142), wr.mul(sin(nut)))).sub(0.013));
  const rim = mix(mix(color(0xaab0b3), color(0x15171a), holes), color(0x6f7578), max(nuts, max(line(wr.sub(0.29), 0.006), line(wr.sub(0.1), 0.005))));
  col = mix(col, rim, isRim);
  col = mix(col, color(0x141517).mul(smoothstep(0.31, 0.36, wr).mul(0.3).add(0.8)), isTyre);
  col = mix(col, color(0x1a1c1f), isMirror);
  col = mix(col, color(0x7c8a94), isGlass);

  // ---- Roughness & metalness -------------------------------------------------------------------------------------------
  const panes = max(max(band, max(pane, rearPane)), door).mul(one.sub(max(shown, max(max(white, footLine), louvres.mul(band)))));
  const lampFaces = max(max(lampGlass, tailLamp), max(reflectors, markers));
  let rough = mix(float(0.3), float(0.07), max(max(panes, lampFaces), isGlass));
  rough = mix(rough, float(0.4), max(isRim, max(isMirror, max(isRoof, isPod))));
  rough = mix(rough, float(0.85), max(max(isTyre, isDark), max(wipers, fog)));
  const metal = mix(mix(float(0.1), float(0.2), panes), float(0.55), max(isRim.mul(one.sub(holes)), max(sillStrip.mul(isSide), isGlass))).mul(one.sub(max(isTyre, isDark)));

  // ---- Lamps lit -------------------------------------------------------------------------------------------------------
  const night = smoothstep(0.6, 1.15, cityUniforms.uInteriorGlow), reversing = step(1.5, lampState.w), on = lampState.w.sub(reversing.mul(2));
  const beat = step(0.5, fract(time.mul(1.4))), turning = mix(lampState.z, lampState.y, left), blink = min(turning, 1).mul(mix(beat, one, step(1.5, turning))), brake = lampState.x;
  const redFace = tailLamp.mul(one.sub(max(turnBlocks, reverseBlock))).mul(guides.mul(0.6).add(0.4));
  const redLit = color(0xff0a10).mul(redFace).mul(brake.mul(1.5).add(night.mul(on).mul(0.55)));
  const amber = color(0xff8a0c).mul(max(max(turnBlocks, wing), turn.mul(lampGlass))).mul(blink).mul(3.4);
  const head = color(0xf4f7ff).mul(lampGlass).mul(on).mul(max(lensEye, second).mul(night.mul(3.4).add(0.7)).add(strip.mul(night.mul(0.6).add(0.7))));
  const small = color(0xf0f6ff).mul(reverseBlock.mul(reversing).mul(2).add(markers.mul(night).mul(on).mul(0.8))).add(decal.rgb.mul(show).mul(inkIs(1)).mul(isRear).mul(night).mul(on).mul(0.35));

  const m = vehicleMaterial();
  m.colorNode = col;
  m.roughnessNode = rough;
  m.metalnessNode = metal;
  mirrorsSurround(m);
  // (the black glass mirrors less of the sky's brightness than the open sky gives: there are houses on the other side)
  m.aoNode = one.sub(mix(band, glassLeaf, door).mul(0.5)).sub(isDark.mul(0.6));
  m.emissiveNode = redLit.add(amber).add(head).add(small);
  m.name = 'Citaro';
  material = m;
  return m;
}
