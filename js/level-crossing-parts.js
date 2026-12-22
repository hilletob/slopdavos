import * as THREE from 'three/webgpu';
import {
  Fn, abs, attribute, cameraPosition, clamp, cos, faceDirection, float, floor, fract, fwidth, int, length, max, min, mix, mx_noise_float, normalize, positionGeometry,
  positionWorld, sin, smoothstep, step, transformNormalToView, varying, vec2, vec3
} from 'three/tsl';
import { nightGlow } from './building-kit.js';
import { winter } from './season.js';

// js/level-crossing-parts.js — what the RhB's level crossings are built of (js/level-crossings.js places it), after
// photographs of the RhB's own and of Swiss practice:
//  - the flashing signal (SSV 3.20): a black triangle, point up, with a red border and a white line inside it, 0.95 m wide,
//    its two lamps low down side by side under deep black hoods, their housings in light grey behind; on a tube banded
//    red and white with a black foot;
//  - the saltire (SSV 3.22): white arms with a red border and red, pointed ends; steep and alone on its post on the
//    RhB's paths, with the yellow high-voltage plate below it; flat above the triangle where lights stand without booms;
//  - the barrier's drive: a grey cast housing on a galvanised pedestal, the yoke turning on it with the boom in front
//    and the counterweights' iron plates behind; the boom in red and white, half a metre a band, with reflectors; over a
//    sidewalk a fringe of rods that hangs from it;
//  - the fork the long booms come to rest in, the signal box, the cables' trough, railings and timber fences.
// All of it one material: painted by where on the part a point lies (aPaint, metres in the part's own frame) and what
// it is (aSkin.w), and set in motion there too: the booms turn in the vertex shader (aLink.x), the lamps take their
// crossing's (aLink.y). A crossing is one draw near by, all of them together one more far off.

export const SKIN = { PLAIN: 0, POST: 1, TRIANGLE: 2, LENS: 3, SALTIRE: 4, BOX: 5, VOLTAGE: 6, BOOM: 7, TROUGH: 8, METAL: 9, TIMBER: 10 };
const RED = [0.62, 0.016, 0.02], WHITE = [0.8, 0.8, 0.78];

// The triangle: its side, the circle inside it, the lamps' place on it (from its middle)
const SIDE_LEN = 0.95, INNER = SIDE_LEN / (2 * Math.sqrt(3)), LAMP = { x: 0.172, y: -0.082, r: 0.098 };
const ARM = { half: 0.66, width: 0.18, tip: 0.055 };
export const PIVOT = 0.98; // the boom's height over the ground at its drive

// --- Geometry ---------------------------------------------------------------------------------------------------------------
/** Collects parts into one indexed geometry: `at` the part's frame in the world, `as` how it is painted */
export class Kit {
  constructor() { this.pos = []; this.nor = []; this.paint = []; this.skin = []; this.link = []; this.index = []; this.m = new THREE.Matrix4(); this.state = { kind: 0, hex: [0.5, 0.5, 0.5], boom: 0, crossing: 0, extra: 0, near: 0 }; }
  /** The frame of the next parts: (x, y, z), turned by yaw */
  at(x, y, z, yaw = 0) { this.m.makeRotationY(yaw).setPosition(x, y, z); return this; }
  as(kind, colour = null) { this.state.kind = kind; if (colour) this.state.hex = colour; return this; }
  /** Whose the next parts are: { boom, crossing, extra, near } (aLink) */
  tie(values) { Object.assign(this.state, values); return this; }
  vertex(p, n, uv) {
    const v = _p.set(...p).applyMatrix4(this.m), w = _n.set(...n).transformDirection(this.m), s = this.state;
    this.pos.push(v.x, v.y, v.z); this.nor.push(Math.round(w.x * 127), Math.round(w.y * 127), Math.round(w.z * 127), 0);
    this.paint.push(uv[0], uv[1]);
    this.skin.push(...s.hex.map((c) => Math.round(Math.sqrt(Math.max(0, Math.min(1, c))) * 255)), s.kind);
    this.link.push(s.boom, s.crossing, s.extra, s.near);
    return this.pos.length / 3 - 1;
  }
  /** A flat convex polygon, counter-clockwise from outside */
  face(pts, uvs = null, normal = null) {
    let n = normal;
    if (!n) { const [a, b, c] = pts, u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]); n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1; n = n.map((v) => v / l); }
    const ax = Math.abs(n[0]) > 0.7, ay = Math.abs(n[1]) > 0.7;
    const ids = pts.map((p, i) => this.vertex(p, n, uvs ? uvs[i] : ax ? [p[2], p[1]] : ay ? [p[0], p[2]] : [p[0], p[1]]));
    for (let i = 2; i < ids.length; i++) this.index.push(ids[0], ids[i - 1], ids[i]);
    return this;
  }
  /** A box, w x h x d about (x, y, z); `open`: without its underside; `along`: painted by x on every side (the boom) */
  box(w, h, d, x = 0, y = 0, z = 0, { open = false, along = false } = {}) {
    const X = [x - w / 2, x + w / 2], Y = [y - h / 2, y + h / 2], Z = [z - d / 2, z + d / 2];
    const uv = along ? (l) => l.map((p) => [p[0], p[1] - y + (p[2] - z)]) : () => null;
    const add = (l) => this.face(l, uv(l));
    add([[X[0], Y[0], Z[1]], [X[1], Y[0], Z[1]], [X[1], Y[1], Z[1]], [X[0], Y[1], Z[1]]]);
    add([[X[1], Y[0], Z[0]], [X[0], Y[0], Z[0]], [X[0], Y[1], Z[0]], [X[1], Y[1], Z[0]]]);
    add([[X[1], Y[0], Z[1]], [X[1], Y[0], Z[0]], [X[1], Y[1], Z[0]], [X[1], Y[1], Z[1]]]);
    add([[X[0], Y[0], Z[0]], [X[0], Y[0], Z[1]], [X[0], Y[1], Z[1]], [X[0], Y[1], Z[0]]]);
    add([[X[0], Y[1], Z[1]], [X[1], Y[1], Z[1]], [X[1], Y[1], Z[0]], [X[0], Y[1], Z[0]]]);
    if (!open) add([[X[0], Y[0], Z[0]], [X[1], Y[0], Z[0]], [X[1], Y[0], Z[1]], [X[0], Y[0], Z[1]]]);
    return this;
  }
  /** A tube from a to b (radius r at a, r1 at b), painted by its height; `cap`: closed at b (and `foot` at a) */
  tube(a, b, r, { r1 = r, seg = 8, cap = true, foot = false } = {}) {
    const A = _a.set(...a), B = _b.set(...b), way = _w.subVectors(B, A).normalize();
    const u = Math.abs(way.y) > 0.9 ? _u.set(1, 0, 0) : _u.set(0, 1, 0), s = _s.crossVectors(u, way).normalize(), t = _t.crossVectors(way, s);
    const ring = (o, q) => Array.from({ length: seg + 1 }, (_, i) => { const w = (i / seg) * Math.PI * 2, c = Math.cos(w), n = Math.sin(w), d = [s.x * c + t.x * n, s.y * c + t.y * n, s.z * c + t.z * n]; return { p: [o.x + d[0] * q, o.y + d[1] * q, o.z + d[2] * q], d }; });
    const R0 = ring(A, r), R1 = ring(B, r1), put = (v) => this.vertex(v.p, v.d, [v.p[0], v.p[1]]);
    const i0 = R0.map(put), i1 = R1.map(put);
    for (let i = 0; i < seg; i++) this.index.push(i0[i], i0[i + 1], i1[i + 1], i0[i], i1[i + 1], i1[i]);
    const w = [way.x, way.y, way.z];
    if (cap) this.face(R1.slice(0, seg).map((v) => v.p), null, w);
    if (foot) this.face(R0.slice(0, seg).map((v) => v.p).reverse(), null, w.map((v) => -v));
    return this;
  }
  /** A plate cut to `outline` ([x, y] counter-clockwise), its front at z, d thick; `back`: the skin of its back and rim */
  plate(outline, z, d, back) {
    const kind = this.state.kind, hex = this.state.hex;
    this.face(outline.map(([x, y]) => [x, y, z]), outline.map((p) => [...p]), [0, 0, 1]);
    this.as(back[0], back[1]);
    this.face([...outline].reverse().map(([x, y]) => [x, y, z - d]), null, [0, 0, -1]);
    if (d > 0.012) outline.forEach(([x, y], i) => { const [X, Y] = outline[(i + 1) % outline.length]; this.face([[x, y, z], [x, y, z - d], [X, Y, z - d], [X, Y, z]]); });
    return this.as(kind, hex);
  }
  get triangles() { return this.index.length / 3; }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.pos.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.nor), 4, true));
    g.setAttribute('aPaint', new THREE.Float32BufferAttribute(this.paint, 2));
    g.setAttribute('aSkin', new THREE.BufferAttribute(new Uint8Array(this.skin), 4, true));
    g.setAttribute('aLink', new THREE.BufferAttribute(new Uint8Array(this.link), 4, true));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.index) : new Uint16Array(this.index), 1));
    return g;
  }
}
const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3(), _s = new THREE.Vector3(), _t = new THREE.Vector3();

const GALVANISED = [0.27, 0.285, 0.295], CAST = [0.25, 0.275, 0.255], IRON = [0.12, 0.13, 0.135], CONCRETE = [0.21, 0.205, 0.19], BLACK = [0.012, 0.012, 0.014], CREAM = [0.5, 0.48, 0.42];

// The triangle's outline about its middle, its corners rounded
function triangleOutline(round) {
  const out = [], r = 0.055, R = INNER * 2 - 2 * r; // (the rounding's centres)
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 2 + (k * Math.PI * 2) / 3, x = Math.cos(a), y = Math.sin(a);
    if (!round) { out.push([x * INNER * 2, y * INNER * 2]); continue; }
    for (let i = 0; i <= round; i++) { const b = a - Math.PI / 3 + ((i / round) * Math.PI * 2) / 3; out.push([x * R + Math.cos(b) * r, y * R + Math.sin(b) * r]); }
  }
  return out;
}
const armOutline = [[-ARM.half, 0], [-ARM.half + ARM.tip, -ARM.width / 2], [ARM.half - ARM.tip, -ARM.width / 2], [ARM.half, 0], [ARM.half - ARM.tip, ARM.width / 2], [-ARM.half + ARM.tip, ARM.width / 2]];

function saltire(K, y, z, slope, near) {
  const base = K.m.clone(), turn = new THREE.Matrix4();
  for (const s of [1, -1]) {
    K.m.copy(base).multiply(turn.makeRotationZ(s * slope)).setPosition(_p.set(0, y, z + (s > 0 ? 0 : -0.012)).applyMatrix4(base));
    K.as(SKIN.SALTIRE).plate(armOutline, 0, near ? 0.012 : 0, [SKIN.METAL, GALVANISED]);
  }
  K.m.copy(base);
}

/** The flashing signal and / or the saltire on their post; the frame: its foot on the ground, +z towards who reads it */
export function signal(K, { triangle = true, cross = null, near = true }) {
  const bottom = 2.12, middle = bottom + INNER, top = !cross ? middle + INNER * 1.5 : cross === 'over' ? 3.62 : 2.82;
  if (near) K.as(SKIN.PLAIN, CONCRETE).tube([0, -0.4, 0], [0, 0.05, 0], 0.17, { seg: 10 }).as(SKIN.METAL, GALVANISED).tube([0, 0.05, 0], [0, 0.09, 0], 0.11, { seg: 8 });
  K.as(SKIN.POST).tube([0, near ? 0.05 : -0.3, 0], [0, top, 0], 0.052, { seg: near ? 10 : 4 });
  if (triangle) {
    K.as(SKIN.TRIANGLE);
    const lift = K.m.clone();
    K.m.multiply(new THREE.Matrix4().makeTranslation(0, middle, 0));
    K.plate(triangleOutline(near ? 4 : 0), 0.1, near ? 0.035 : 0, [SKIN.METAL, IRON]);
    if (near) {
      for (const s of [-1, 1]) {
        // the lens, the ring round it, the hood over it (longer above, open below)
        const seg = 14, c = [s * LAMP.x, LAMP.y], ring = (r, z, a) => [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, z];
        K.as(SKIN.LENS).tie({ extra: s > 0 ? 1 : 0 });
        const disc = Array.from({ length: seg }, (_, i) => (i / seg) * Math.PI * 2);
        K.face(disc.map((a) => ring(LAMP.r, 0.108, a)), disc.map((a) => [Math.cos(a) * LAMP.r, Math.sin(a) * LAMP.r]), [0, 0, 1]);
        K.tie({ extra: 0 }).as(SKIN.PLAIN, BLACK);
        const from = -0.62, to = Math.PI + 0.62, n = 12, r0 = LAMP.r + 0.008;
        const deep = (a) => 0.1 + 0.07 + 0.2 * Math.max(0, Math.sin(a) * 0.62 + 0.38) ** 0.8;
        for (let i = 0; i < n; i++) {
          const a = from + ((to - from) * i) / n, b = from + ((to - from) * (i + 1)) / n, r1 = r0 + 0.014;
          K.face([ring(r0, 0.1, a), ring(r1, deep(a), a), ring(r1, deep(b), b), ring(r0, 0.1, b)]); // (seen from both sides)
        }
        // behind: the lamp's housing
        K.as(SKIN.PLAIN, CREAM).box(0.2, 0.235, 0.1, s * LAMP.x * 0.86, LAMP.y, 0.012);
      }
      K.as(SKIN.METAL, GALVANISED).box(0.16, 0.05, 0.12, 0, 0.12, 0.02).box(0.16, 0.05, 0.12, 0, -0.24, 0.02);
      K.as(SKIN.PLAIN, [0.05, 0.05, 0.055]).tube([0.07, -0.13, -0.02], [0.056, -0.9, 0.0], 0.012, { seg: 5, cap: false }); // (the cable down the post)
    }
    K.m.copy(lift);
  }
  if (cross === 'over') saltire(K, 3.3, 0.075, 0.47, near);
  if (cross === 'alone') {
    saltire(K, 2.36, 0.075, 1.1, near);
    if (near) K.as(SKIN.VOLTAGE).plate([[-0.1, 1.58], [0.1, 1.58], [0.1, 1.78], [-0.1, 1.78]], 0.066, 0.006, [SKIN.METAL, GALVANISED]);
  }
}

/** The barrier's drive on its pedestal; the frame: on the ground, +x along the boom, which turns at PIVOT over it */
export function drive(K, near = true) {
  if (!near) { K.as(SKIN.PLAIN, CAST).box(0.34, 1.35, 0.36, 0, 0.5, 0, { open: true }); return; }
  K.as(SKIN.PLAIN, CONCRETE).box(0.74, 0.5, 0.66, 0, -0.17, 0, { open: true });
  K.as(SKIN.METAL, GALVANISED).box(0.56, 0.025, 0.5, 0, 0.09, 0).box(0.3, 0.56, 0.27, 0, 0.38, 0, { open: true });
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.tube([x * 0.23, 0.1, z * 0.2], [x * 0.23, 0.145, z * 0.2], 0.022, { seg: 6 });
  K.as(SKIN.METAL, [0.33, 0.34, 0.35]).tube([0, 0.32, 0.12], [0, 0.32, 0.165], 0.1, { seg: 10 });
  // the cast housing: a belt round its middle, tapering below, a sloping lid above
  const rings = [[0.6, 0.15, 0.14], [0.72, 0.205, 0.17], [0.86, 0.215, 0.185], [0.86, 0.235, 0.2], [0.9, 0.235, 0.2], [0.9, 0.215, 0.185], [1.1, 0.205, 0.175], [1.16, 0.15, 0.125]];
  K.as(SKIN.PLAIN, CAST);
  const corner = ([y, a, b]) => { const c = 0.045; return [[a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c], [-a + c, -b], [a - c, -b]].map(([x, z]) => [x, y, z]); };
  for (let i = 1; i < rings.length; i++) { const A = corner(rings[i - 1]), B = corner(rings[i]); for (let k = 0; k < 8; k++) { const l = (k + 1) % 8; K.face([A[l], A[k], B[k], B[l]]); } }
  K.face(corner(rings.at(-1)).reverse());
  // the axle's ends
  K.as(SKIN.METAL, IRON).tube([0, PIVOT, -0.2], [0, PIVOT, -0.285], 0.06, { seg: 10 }).tube([0, PIVOT, 0.2], [0, PIVOT, 0.285], 0.06, { seg: 10 });
}

/** The boom with its yoke and counterweights, in the boom's own frame (the vertex shader puts it on its pivot): `len` metres
 *  from the pivot to the tip; `fringe`: [from, to] metres along it where the rods hang */
export function boom(K, len, { near = true, fringe = null } = {}) {
  const start = 0.46;
  K.m.identity();
  if (near) {
    for (const z of [-0.262, 0.262]) {
      K.as(SKIN.METAL, GALVANISED).box(1.0, 0.09, 0.016, -0.04, 0, z);
      // the plates of iron behind
      K.as(SKIN.PLAIN, IRON); for (let i = 0; i < 4; i++) K.box(0.075, 0.36, 0.1, -0.7 + i * 0.081, 0, z + Math.sign(z) * 0.03);
    }
    K.as(SKIN.METAL, GALVANISED).box(0.03, 0.12, 0.54, 0.45, 0, 0).box(0.16, 0.13, 0.09, 0.53, 0, 0);
  } else K.as(SKIN.PLAIN, IRON).box(0.36, 0.34, 0.5, -0.58, 0, 0, { open: true });
  K.as(SKIN.BOOM).box(len - start, 0.115, 0.055, (len + start) / 2, 0, 0, { along: true });
  if (near) {
    // the reflectors on both sides, the tip's black cap
    for (let x = start + 1.25; x < len - 0.1; x += 1.0) for (const z of [-1, 1]) K.as(SKIN.METAL, [0.55, 0.05, 0.03]).box(0.075, 0.075, 0.012, x, 0, z * 0.032);
    K.as(SKIN.PLAIN, BLACK).box(0.03, 0.125, 0.065, len, 0, 0);
    if (fringe) {
      // (y: how far a rod's end hangs below the boom: the shader lets it hang whatever the boom does)
      K.tie({ extra: 1 }).as(SKIN.PLAIN, WHITE);
      for (let x = fringe[0]; x < fringe[1]; x += 0.13) K.face([[x, -0.56, 0.0], [x + 0.022, -0.56, 0.0], [x + 0.022, -0.02, 0.0], [x, -0.02, 0.0]], null, [0, 0.2, 0.98]);
      K.tie({ extra: 0 });
    }
  }
}

/** The fork a long boom comes to rest in; the frame: on the ground under the boom, +x along it */
export function fork(K, height) {
  K.as(SKIN.PLAIN, CONCRETE).tube([0, -0.4, 0], [0, 0.04, 0], 0.13, { seg: 8 });
  K.as(SKIN.POST).tube([0, 0.04, 0], [0, height - 0.14, 0], 0.036, { seg: 8 });
  K.as(SKIN.METAL, GALVANISED).box(0.06, 0.03, 0.17, 0, height - 0.125, 0).box(0.06, 0.24, 0.018, 0, height - 0.02, 0.08).box(0.06, 0.24, 0.018, 0, height - 0.02, -0.08);
}

/** The signal box beside the track: the relays' cupboard, `w` wide, on its plinth; +z its doors */
export function cabinet(K, { w = 1.05, h = 1.32, d = 0.46, near = true } = {}) {
  if (!near) { K.as(SKIN.PLAIN, [0.25, 0.262, 0.25]).box(w, h + 0.3, d, 0, h / 2, 0, { open: true }); return; }
  K.as(SKIN.PLAIN, CONCRETE).box(w + 0.08, 0.5, d + 0.08, 0, -0.15, 0, { open: true });
  K.as(SKIN.BOX, [0.25, 0.262, 0.25]).box(w, h - 0.1, d, 0, 0.1 + (h - 0.1) / 2, 0, { open: true });
  K.as(SKIN.PLAIN, [0.21, 0.22, 0.21]).box(w + 0.09, 0.05, d + 0.1, 0, h + 0.025, 0.01);
}

/** A stretch of railing from one end to the other ([x, y, z] in the world): galvanised tube with two rails, or timber */
export function railing(K, a, b, timber) {
  K.m.identity();
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / (timber ? 2 : 1.7))), at = (i) => a.map((v, k) => v + ((b[k] - v) * i) / n);
  for (let i = 0; i <= n; i++) {
    const [x, y, z] = at(i);
    if (timber) K.as(SKIN.TIMBER, [0.13, 0.085, 0.055]).tube([x, y - 0.4, z], [x, y + 1.08, z], 0.065, { seg: 6 });
    else K.as(SKIN.METAL, GALVANISED).tube([x, y - 0.3, z], [x, y + 1.02, z], 0.026, { seg: 6 });
    if (i < n) for (const h of timber ? [0.92, 0.5] : [1.02, 0.55]) {
      const q = at(i + 1), o = timber ? 0.075 : 0, nx = -(b[2] - a[2]) / L * o, nz = (b[0] - a[0]) / L * o;
      if (timber) K.as(SKIN.TIMBER, [0.2, 0.15, 0.1]);
      K.tube([x + nx, y + h, z + nz], [q[0] + nx, q[1] + h, q[2] + nz], timber ? 0.05 : 0.022, { seg: 6, foot: true });
    }
  }
}

/** The cables' trough along the track: concrete lids, each [x, y, z, yaw, length] laid on the ground */
export function trough(K, x, y, z, yaw, len) { K.at(x, y, z, yaw).as(SKIN.TROUGH, CONCRETE).box(len, 0.3, 0.32, 0, -0.06, 0, { open: true }); }

// --- The material ---------------------------------------------------------------------------------------------------------------
const cov = (d) => clamp(float(0.5).sub(d.div(fwidth(d).max(1e-5))), 0, 1); // (inside where d < 0, smooth over a pixel)
const id = (name, channel) => { const a = attribute(name, 'vec4'); return a[channel].mul(255).add(0.5); };

/** `pivots`: per boom (x, y, z, yaw); `poses`: per boom (angle, swing); `states`: per crossing (left lamp, right lamp, near) */
export function hardwareMaterial({ pivots, poses, states }) {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.6, metalness: 0 });
  m.name = 'LevelCrossing';
  const n = varying(vec3(0, 1, 0), 'vCrossingN'), lamps = varying(vec2(0), 'vCrossingLamps');
  m.positionNode = Fn(() => {
    const p = positionGeometry.toVar(), nn = attribute('normal', 'vec4').xyz.toVar();
    const b = int(id('aLink', 'x')), state = states.element(int(id('aLink', 'y'))), extra = floor(id('aLink', 'z')), near = floor(id('aLink', 'w'));
    const P = pivots.element(b), Q = poses.element(b), on = step(0.5, float(b));
    // the boom up about its axle; a rod of the fringe keeps hanging, drawn up as the boom rises
    const c = cos(Q.x), s = sin(Q.x), hang = extra.mul(on), y = mix(p.y, float(0), hang);
    const q = vec3(p.x.mul(c).sub(y.mul(s)), p.x.mul(s).add(y.mul(c)).add(p.y.mul(hang).mul(c.max(0.05))), p.z);
    const nq = vec3(nn.x.mul(c).sub(nn.y.mul(s)), nn.x.mul(s).add(nn.y.mul(c)), nn.z);
    const w = P.w.add(Q.y), cw = cos(w), sw = sin(w);
    const turned = vec3(q.x.mul(cw).add(q.z.mul(sw)), q.y, q.z.mul(cw).sub(q.x.mul(sw))).add(P.xyz);
    n.assign(mix(nn, vec3(nq.x.mul(cw).add(nq.z.mul(sw)), nq.y, nq.z.mul(cw).sub(nq.x.mul(sw))), on));
    lamps.assign(state.xy);
    // (the plain ones step back where the crossing is drawn near by)
    return mix(p, turned, on).mul(mix(float(1).sub(state.z), float(1), near));
  })();
  m.normalNode = transformNormalToView(normalize(n)).mul(faceDirection);

  const skin = attribute('aSkin', 'vec4'), kind = floor(skin.w.mul(255).add(0.5)), uv = attribute('aPaint', 'vec2'), u = uv.x, v = uv.y;
  const is = (k) => step(k - 0.5, kind).mul(step(kind, k + 0.5));
  const red = vec3(...RED), white = vec3(...WHITE), plain = skin.xyz.mul(skin.xyz);
  const grain = mx_noise_float(positionWorld.mul(7)).mul(0.5).add(0.5);
  // (1 in the first band of every two, 0 in the second)
  const bands = (x, size) => cov(abs(fract(x.div(size * 2).add(0.25)).sub(0.5)).mul(size * 2).sub(size / 2));
  // the post: a black foot, then white and red
  const post = mix(vec3(0.014), mix(red, white, bands(v.sub(0.5), 0.5)), cov(float(0.5).sub(v)));
  // the triangle: how far in from its edge; the lamps where no lens is laid over it (far off)
  const edge = float(INNER).sub(max(v.negate(), v.mul(0.5).add(abs(u).mul(0.8660254))));
  const at = length(vec2(abs(u).sub(LAMP.x), v.sub(LAMP.y))), side = step(0, u), lit = mix(lamps.x, lamps.y, side);
  const lens = cov(at.sub(LAMP.r));
  const triangle = mix(mix(mix(vec3(0.011), white, cov(edge.sub(0.068))), red, cov(edge.sub(0.04))), vec3(0.07, 0.006, 0.006), lens);
  // the lens itself: ribbed dark red glass; lit, white-hot in the middle
  const half = floor(id('aLink', 'z')), r = length(uv), glass = is(SKIN.LENS), shine = mix(lamps.x, lamps.y, half);
  const ribs = fract(r.mul(55)).sub(0.5).abs().mul(0.7).add(0.65);
  const lamp = glass.mul(shine).mul(smoothstep(LAMP.r, 0.02, r).mul(0.75).add(0.45)).add(is(SKIN.TRIANGLE).mul(lens).mul(lit).mul(smoothstep(LAMP.r * 1.2, 0.03, at)));
  // the saltire's arm: white, red round it and at its ends
  const arm = mix(red, white, cov(max(abs(v).sub(ARM.width / 2 - 0.036), abs(u).sub(ARM.half - 0.115))));
  // the signal box: two doors, their vents, a lock
  const seam = min(abs(u), min(abs(v.sub(0.22)), abs(v.sub(1.2)))), slots = cov(abs(abs(u).sub(0.26)).sub(0.13)).mul(cov(abs(v.sub(1.06)).sub(0.055))).mul(step(0.5, fract(v.mul(42))));
  const box = plain.mul(float(1).sub(cov(seam.sub(0.004)).mul(0.6))).mul(float(1).sub(slots.mul(0.55))).mul(float(1).sub(cov(length(vec2(u.sub(0.06), v.sub(0.7))).sub(0.016)).mul(0.7)));
  // high voltage: a red flash on yellow
  const zig = abs(u.add(fract(v.sub(1.58).mul(5).mul(1.5)).sub(0.5).mul(0.05)).add(v.sub(1.68).mul(-0.25))).sub(0.013);
  const rim = max(abs(u), abs(v.sub(1.68))).sub(0.09);
  const voltage = mix(vec3(0.02), mix(vec3(0.75, 0.5, 0.02), vec3(0.55, 0.02, 0.02), cov(max(zig, abs(v.sub(1.68)).sub(0.06)))), cov(rim));
  const stripes = mix(red, white, bands(u.sub(0.46), 0.5));
  const joints = cov(abs(fract(u.mul(2)).sub(0.5)).mul(0.5).sub(0.008));
  let c = plain;
  c = mix(c, post, is(SKIN.POST));
  c = mix(c, triangle, is(SKIN.TRIANGLE));
  c = mix(c, vec3(0.085, 0.006, 0.006).mul(ribs), glass);
  c = mix(c, arm, is(SKIN.SALTIRE));
  c = mix(c, box, is(SKIN.BOX));
  c = mix(c, voltage, is(SKIN.VOLTAGE));
  c = mix(c, stripes, is(SKIN.BOOM));
  c = mix(c, plain.mul(float(1).sub(joints.mul(0.6))).mul(grain.mul(0.4).add(0.8)), is(SKIN.TROUGH));
  c = mix(c, plain.mul(grain.mul(0.6).add(0.7)), is(SKIN.TIMBER));
  // (weather: a little dirt, more towards the ground)
  c = c.mul(grain.mul(0.14).add(0.88));
  m.colorNode = mix(c, vec3(0.8, 0.83, 0.88), winter.mul(smoothstep(0.75, 0.95, n.y)).mul(step(kind, 1.5).add(is(SKIN.TROUGH)).add(is(SKIN.TIMBER)).min(1)).mul(0.9));
  const metal = is(SKIN.METAL);
  m.metalnessNode = metal.mul(0.55);
  m.roughnessNode = mix(mix(float(0.62), float(0.45), metal), float(0.12), glass);
  // the lamps; and the retroreflective faces, a little by night
  const sheeting = is(SKIN.TRIANGLE).mul(float(1).sub(lens)).add(is(SKIN.SALTIRE)).add(is(SKIN.BOOM)).add(is(SKIN.POST).mul(0.5));
  // (seen from afar: a lamp is less than a pixel there, and all its light goes into it)
  const carry = smoothstep(14, 90, length(positionWorld.sub(cameraPosition))).mul(nightGlow().mul(6).add(3)).add(1);
  // (kept under the tone mapper's shoulder, on which a pure red turns orange)
  m.emissiveNode = vec3(1, 0, 0.03).mul(lamp).mul(nightGlow().mul(1.1).add(1.5)).mul(carry).add(vec3(1, 0.05, 0.06).mul(glass).mul(shine).mul(smoothstep(0.05, 0.0, r)).mul(0.8)).add(c.mul(sheeting).mul(nightGlow()).mul(0.1));
  return m;
}

export const LAY = { RUBBER: 0, PLATES: 1, LINE: 2 };
// The rails' heads (half a metre out from the track's middle, js/trams.js) and the grooves for the wheels' flanges inside them
const RAIL = 0.5, HEAD = 0.036, GROOVE = 0.062;
/** What lies on the ground: the panels between and beside the rails, the stop lines. aLay: (from the track's middle, along
 *  the track, what it is, from the road's middle), metres */
export function surfaceMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  m.name = 'LevelCrossingGround';
  const a = attribute('aLay', 'vec4'), o = abs(a.x), s = a.y, kind = a.z;
  const plates = step(0.5, kind).mul(step(kind, 1.5)), line = step(1.5, kind);
  const grit = mx_noise_float(positionWorld.xz.mul(23)).mul(0.5).add(0.5), blotch = mx_noise_float(positionWorld.xz.mul(1.3)).mul(0.5).add(0.5);
  const joint = (x, size, w) => cov(float(size / 2).sub(abs(fract(x.div(size)).sub(0.5)).mul(size)).sub(w));
  // rubber: black mats 0.6 m long with small studs; the plates: light grey, a metre each
  const studs = cov(length(fract(vec2(a.x, s).mul(14)).sub(0.5)).sub(0.3)).mul(smoothstep(0.03, 0.006, fwidth(s)));
  const rubber = mix(vec3(0.026, 0.026, 0.028), vec3(0.05, 0.05, 0.05), grit.mul(0.5).add(blotch.mul(0.5))).add(studs.mul(0.012)).mul(float(1).sub(joint(s, 0.6, 0.006).mul(0.75)));
  const grey = mix(vec3(0.105, 0.11, 0.115), vec3(0.165, 0.168, 0.17), grit.mul(0.4).add(blotch.mul(0.6))).mul(float(1).sub(joint(s, 1, 0.008).mul(0.7)));
  let c = mix(rubber, grey, plates);
  // (two rows of tyre marks and dust along the road)
  c = mix(c, c.mul(1.5).add(0.012), smoothstep(0.55, 0.0, abs(abs(a.w).sub(1.5)).sub(0.1)).mul(blotch).mul(0.5));
  // the concrete beam that holds the mats, the joint of bitumen to the asphalt
  const beam = cov(float(1.25).sub(o));
  c = mix(c, mix(vec3(0.1, 0.098, 0.092), vec3(0.16, 0.155, 0.146), grit).mul(float(1).sub(joint(s, 1.2, 0.006).mul(0.6))), beam);
  c = mix(c, vec3(0.012), cov(abs(o.sub(1.25)).sub(0.012)).max(cov(float(1.465).sub(o))));
  // the rails: the polished head, the groove inside it, a narrow gap outside
  const head = cov(abs(o.sub(RAIL)).sub(HEAD)).mul(float(1).sub(line)), inside = cov(abs(o.sub(RAIL - HEAD - GROOVE / 2)).sub(GROOVE / 2)), outside = cov(abs(o.sub(RAIL + HEAD + 0.012)).sub(0.012));
  c = mix(c, vec3(0.006, 0.0055, 0.005), inside.max(outside));
  c = mix(c, vec3(0.5, 0.51, 0.52), head);
  const paint = mix(vec3(0.62, 0.61, 0.57), vec3(0.76, 0.75, 0.71), blotch).mul(grit.mul(0.25).add(0.8));
  // (in winter ploughed and driven clear: snow left in the studs and joints, more on the paths)
  const snow = winter.mul(smoothstep(0.35, 0.75, blotch.mul(0.6).add(grit.mul(0.4)))).mul(plates.mul(0.2).add(0.45)).mul(float(1).sub(head)).mul(float(1).sub(inside));
  m.colorNode = mix(mix(c, paint, line.mul(float(1).sub(winter.mul(0.75)))), vec3(0.6, 0.63, 0.68), snow);
  m.metalnessNode = head.mul(0.85);
  m.roughnessNode = mix(mix(float(0.86), float(0.75), plates), float(0.3), head);
  return m;
}
