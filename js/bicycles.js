import * as THREE from 'three/webgpu';
import {
  Fn, abs, atan, attribute, clamp, cos, cross, float, fract, int, length, mix, normalLocal, positionGeometry, positionLocal,
  sin, smoothstep, step, uniform, uniformArray, varying, vec2, vec3
} from 'three/tsl';
import { QUALITY } from './quality.js';
import { cityUniforms } from './tsl-materials.js';

// js/bicycles.js
// The bicycles of Davos, built in code after photographs of the bikes ridden here today, no maker's name on any:
//   ebike  a trekking e-bike: diamond frame with the battery in its thick down tube, the motor at the bottom bracket,
//          suspension fork, disc brakes, mudguards, carrier, lamps, kickstand; 28" wheels with 50 mm tyres. The player's
//          bike, and most of the traffic's
//   mtb    a full suspension mountain bike: a 29" wheel ahead, 27.5" behind, knobbly tyres, wide bars, 160 mm fork, the
//          shock under the top tube (the mission mtb-race; the traffic)
//   road   a racing bike with drop bars, deep rims and 28 mm tyres (the traffic)
//   cargo  the pharmacy's long john: the load between the bars and a small front wheel steered by a rod
//
// One bike is one draw. Every vertex names its part (PART: the steering, the fork's lowers, the wheels, the cranks …) and
// what it is painted with; a part is a 3 x 4 matrix in one uniform array (createBicycle: the player's), or is turned in
// the vertex stage from a few numbers per instance (createBikeTraffic). The traffic's three kinds share ONE geometry: the
// same tubes in the same order, with a position, a normal and a paint for each kind (what a kind lacks is folded to a
// point), so a street full of them is one draw near and one far.
//
// Space: z ahead, y up, x to the left, the origin on the ground midway between the wheels, metres. The chain is on the
// right (-x), the discs on the left.

export const PART = {
  FRAME: 0, STEER: 1, FORK: 2, FRONT_WHEEL: 3, REAR_WHEEL: 4, CRANK: 5, PEDAL_L: 6, PEDAL_R: 7, SWING: 8, SHOCK: 9, SHOCK_ROD: 10,
  SEAT: 11, STAND: 12, BARS: 13, LINK: 14
};
const PARTS = 15;
/** What a vertex's channel says to the material (surf.z) */
const CH = { PLAIN: 0, PAINT: 1, ACCENT: 2, FRONT_LAMP: 3, TAIL_LAMP: 4, CHAIN: 5, TYRE: 6, ROTOR: 7, COG: 8, SCREEN: 9 };

const CRANK = 0.17;
export const PEDAL_X = 0.135;

// --- The measures ---------------------------------------------------------------------------------------------------------
// [y, z] in the bike's middle plane; read off the photographs with the wheel's size as the scale.
// head: the head tube's top and foot (the steering axis runs through both); bars: the points of one half of the handlebar
// [x, y, z] from the stem outwards; grip: where the hand's middle is and which way the grip runs there; seat: the saddle's
// top; travel: how far fork and shock give (m); lean, stand: the rider (js/bike-riders.js)
const EBIKE = {
  front: { r: 0.36, half: 0.026, rim: 0.03, z: 0.572 }, rear: { r: 0.36, half: 0.026, rim: 0.03, z: -0.572 },
  bracket: [0.288, -0.086], head: [[0.935, 0.322], [0.795, 0.371]], legX: 0.064, legAhead: 0.02,
  seatTube: [[0.33, -0.1], [0.712, -0.219]], seat: [0.965, -0.3], stem: [[0.935, 0.322], [0.992, 0.304], [1.032, 0.375]],
  topTube: [[0.885, 0.335], [0.8, 0.12], [0.69, -0.205]], topTubeR: [0.021, 0.026],
  downTube: [[0.845, 0.352], [0.62, 0.17], [0.372, -0.024]], downTubeR: [0.036, 0.052],
  chainStay: [[0.302, -0.13], [0.312, -0.3], [0.352, -0.555]], seatStay: [[0.672, -0.212], [0.545, -0.375], [0.392, -0.556]],
  bars: [[0, 1.032, 0.4], [0.05, 1.032, 0.4], [0.1, 1.04, 0.402], [0.15, 1.052, 0.4], [0.2, 1.058, 0.39], [0.24, 1.058, 0.378], [0.29, 1.057, 0.362], [0.335, 1.056, 0.346]],
  grip: { at: [0.285, 1.057, 0.363], dir: [1, 0, -0.33] }, gripFrom: 5,
  lever: [[0.18, 1.05, 0.42], [0.215, 1.03, 0.448], [0.29, 1.022, 0.43]], clamp: [[0.165, 1.052, 0.4], [0.215, 1.056, 0.392]],
  travel: [0.06, 0], lean: 0.3, stand: 0
};
const MTB = {
  front: { r: 0.372, half: 0.031, rim: 0.024, z: 0.617 }, rear: { r: 0.355, half: 0.032, rim: 0.024, z: -0.6 },
  bracket: [0.325, -0.172], head: [[0.945, 0.296], [0.83, 0.351]], legX: 0.072, legAhead: 0.016,
  seatTube: [[0.4, -0.185], [0.725, -0.262]], seat: [0.985, -0.318], stem: [[0.945, 0.296], [0.99, 0.275], [1.0, 0.318]],
  topTube: [[0.915, 0.305], [0.79, 0.09], [0.625, -0.225]], topTubeR: [0.022, 0.03],
  downTube: [[0.88, 0.325], [0.66, 0.15], [0.374, -0.078]], downTubeR: [0.038, 0.058],
  chainStay: [[0.345, -0.205], [0.345, -0.38], [0.36, -0.585]], seatStay: [[0.585, -0.19], [0.485, -0.385], [0.385, -0.59]],
  bars: [[0, 1.0, 0.338], [0.045, 1.0, 0.338], [0.1, 1.014, 0.336], [0.16, 1.022, 0.33], [0.22, 1.024, 0.322], [0.27, 1.025, 0.314], [0.33, 1.026, 0.303], [0.385, 1.027, 0.292]],
  grip: { at: [0.33, 1.026, 0.303], dir: [1, 0.02, -0.19] }, gripFrom: 5,
  lever: [[0.2, 1.016, 0.355], [0.24, 0.998, 0.38], [0.315, 0.99, 0.366]], clamp: [[0.19, 1.02, 0.33], [0.245, 1.022, 0.322]],
  swing: [0.372, -0.15], shock: [[0.7, 0.012], [0.585, -0.176]], travel: [0.15, 0.13], lean: 0.52, stand: 1
};
const ROAD = {
  front: { r: 0.339, half: 0.0145, rim: 0.045, z: 0.51 }, rear: { r: 0.339, half: 0.0145, rim: 0.045, z: -0.51 },
  bracket: [0.274, -0.1], head: [[0.865, 0.29], [0.71, 0.338]], legX: 0.047, legAhead: 0.014,
  seatTube: [[0.3, -0.107], [0.775, -0.238]], seat: [0.985, -0.31], stem: [[0.865, 0.29], [0.9, 0.279], [0.925, 0.375]],
  topTube: [[0.845, 0.297], [0.812, 0.05], [0.768, -0.235]], topTubeR: [0.016, 0.018],
  downTube: [[0.745, 0.326], [0.53, 0.13], [0.3, -0.075]], downTubeR: [0.021, 0.03],
  chainStay: [[0.29, -0.13], [0.302, -0.3], [0.332, -0.495]], seatStay: [[0.71, -0.224], [0.53, -0.355], [0.365, -0.498]],
  bars: [[0, 0.93, 0.39], [0.11, 0.932, 0.388], [0.19, 0.932, 0.4], [0.206, 0.93, 0.46], [0.21, 0.9, 0.506], [0.213, 0.85, 0.508], [0.216, 0.812, 0.462], [0.218, 0.802, 0.38]],
  grip: { at: [0.205, 0.965, 0.475], dir: [0.86, 0.05, -0.5] }, gripFrom: 3,
  lever: [[0.206, 0.965, 0.535], [0.208, 0.91, 0.552], [0.212, 0.84, 0.528]], clamp: [[0.205, 0.935, 0.45], [0.206, 0.972, 0.54]],
  travel: [0, 0], lean: 0.74, stand: 0
};
// The long john (Pixel calibration of the first version: docs/cargo-bike-reference.md, 2.43 m overall); its rider sits
// upright. `steer`: the bars' axis (upright), `head` the front wheel's
const CARGO = {
  front: { r: 0.248, half: 0.025, rim: 0.024, z: 0.925 }, rear: { r: 0.332, half: 0.026, rim: 0.026, z: -0.92 },
  bracket: [0.279, -0.542], head: [[0.665, 0.7], [0.5, 0.775]], legX: 0.062, legAhead: 0.02,
  seatTube: [[0.3, -0.55], [0.69, -0.664]], seat: [0.985, -0.735], stem: [[0.8, -0.115], [0.93, -0.105], [0.945, -0.07]],
  bars: [[0, 0.945, -0.05], [0.05, 0.946, -0.05], [0.12, 0.95, -0.055], [0.18, 0.957, -0.066], [0.22, 0.96, -0.08], [0.25, 0.96, -0.096], [0.3, 0.96, -0.12], [0.345, 0.96, -0.142]],
  grip: { at: [0.295, 0.96, -0.118], dir: [1, 0, -0.5] }, gripFrom: 5,
  lever: [[0.19, 0.955, -0.036], [0.225, 0.935, -0.02], [0.3, 0.928, -0.05]], clamp: [[0.18, 0.957, -0.062], [0.23, 0.96, -0.084]],
  chainStay: [[0.279, -0.58], [0.285, -0.72], [0.327, -0.9]], seatStay: [[0.66, -0.655], [0.52, -0.77], [0.362, -0.902]],
  travel: [0, 0], lean: 0.3, stand: 0
};
export const BIKES = { ebike: EBIKE, mtb: MTB, road: ROAD, cargo: CARGO };
export const BIKE_KINDS = ['ebike', 'mtb', 'road']; // (the traffic's, in the order of its instances' kind)

const linear = (hex) => new THREE.Color(hex);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const at = ([y, z], x = 0) => [x, y, z];
/** The steering axis: its foot on the top of the head tube, its direction up */
const steerAxis = (m) => {
  if (m === CARGO) return { p: new THREE.Vector3(0, 0.8, -0.115), up: new THREE.Vector3(0, 1, 0) };
  const [a, b] = m.head;
  return { p: new THREE.Vector3(0, a[0], a[1]), up: new THREE.Vector3(0, a[0] - b[0], a[1] - b[1]).normalize() };
};
const forkAxis = (m) => { const [a, b] = m.head; return { p: new THREE.Vector3(0, a[0], a[1]), up: new THREE.Vector3(0, a[0] - b[0], a[1] - b[1]).normalize() }; };
/** The point of the fork's legs at the height y */
const legAt = (m, y) => { const [a, b] = m.head; return [y, a[1] + ((a[0] - y) * (b[1] - a[1])) / (a[0] - b[0]) + m.legAhead]; };

// --- Paints: colour, roughness, metalness, channel ------------------------------------------------------------------------
const P = {
  paint: { c: 0xffffff, r: 0.3, m: 0.35, ch: CH.PAINT },
  accent: { c: 0xffffff, r: 0.34, m: 0.15, ch: CH.ACCENT },
  black: { c: 0x141517, r: 0.42, m: 0.25 },
  matt: { c: 0x1b1c1e, r: 0.7, m: 0.05 },
  battery: { c: 0x101113, r: 0.34, m: 0.1 },
  rubber: { c: 0x141414, r: 0.9, m: 0 },
  grip: { c: 0x1a1a1b, r: 0.88, m: 0 },
  saddle: { c: 0x19191b, r: 0.62, m: 0 },
  tyre: { c: 0x000000, r: 0.92, m: 0, ch: CH.TYRE },
  knob: { c: 0x101010, r: 0.94, m: 0 },
  rim: { c: 0x17181a, r: 0.38, m: 0.4 },
  spoke: { c: 0xa9adb0, r: 0.35, m: 0.75 },
  darkSpoke: { c: 0x2a2c2e, r: 0.4, m: 0.6 },
  steel: { c: 0xc3c7ca, r: 0.28, m: 0.85 },
  gold: { c: 0xb98a3c, r: 0.22, m: 0.8 },
  chrome: { c: 0xd9dcde, r: 0.14, m: 0.92 },
  rotor: { c: 0x9ba0a3, r: 0.32, m: 0.8, ch: CH.ROTOR },
  cog: { c: 0x8f9497, r: 0.38, m: 0.8, ch: CH.COG },
  darkCog: { c: 0x3a3d40, r: 0.42, m: 0.7, ch: CH.COG },
  chain: { c: 0x9ba0a3, r: 0.36, m: 0.8, ch: CH.CHAIN },
  lens: { c: 0xe8edf0, r: 0.12, m: 0.1, ch: CH.FRONT_LAMP },
  tail: { c: 0x9c0f12, r: 0.25, m: 0, ch: CH.TAIL_LAMP },
  screen: { c: 0x20312f, r: 0.2, m: 0, ch: CH.SCREEN },
  deck: { c: 0x2a2d31, r: 0.94, m: 0 },
  amber: { c: 0xe07b10, r: 0.35, m: 0 }
};

// --- The kit: tubes, rings round the axles, boxes into one indexed geometry -------------------------------------------------
const _t = new THREE.Vector3(), _a = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3(), _c = new THREE.Color();

class Kit {
  constructor() {
    this.pos = []; this.nor = []; this.tint = []; this.surf = []; this.index = [];
    this.part = PART.FRAME;
    this.fold = false; // (the traffic: what this kind lacks still has its vertices, all in one point)
  }

  get count() { return this.pos.length / 3; }

  vertex(x, y, z, nx, ny, nz, paint, shade = null) {
    if (this.fold) { x = 0; y = 0.5; z = 0; }
    this.pos.push(x, y, z);
    const l = Math.hypot(nx, ny, nz) || 1;
    this.nor.push(nx / l, ny / l, nz / l);
    _c.setHex(paint.c);
    if (shade === null) this.tint.push(_c.r, _c.g, _c.b); else this.tint.push(shade, shade, shade); // (a tyre: how far down its side)
    this.surf.push(paint.r, paint.m, paint.ch || 0, this.part);
    return this.count - 1;
  }

  face(a, b, c) { this.index.push(a, b, c); }
  quad(a, b, c, d) { this.index.push(a, b, c, a, c, d); }

  /**
   * A tube through `points` ([x, y, z]); `radius`: a number, [across, up] or one of these per point. `sides` round it,
   * `box`: 0 round .. 1 nearly square; `smooth`: extra points along (Catmull-Rom) between each two; `ref`: what "across"
   * leans on (the x axis, or z for the bars); caps: closed ends
   */
  tube(points, radius, paint, { sides = 8, box = 0, smooth = 0, ref = null, caps = false, turn = 0 } = {}) {
    const many = Array.isArray(radius) && (Array.isArray(radius[0]) || radius.length === points.length && points.length > 2);
    let R = points.map((_, i) => { const r = many ? radius[i] : radius; return Array.isArray(r) ? r : [r, r]; });
    let V = points.map((p) => new THREE.Vector3(...p));
    if (smooth) {
      const curve = new THREE.CatmullRomCurve3(V, false, 'centripetal'), n = (V.length - 1) * (smooth + 1), S = R;
      V = Array.from({ length: n + 1 }, (_, i) => curve.getPoint(i / n));
      R = V.map((_, i) => { const f = (i / n) * (S.length - 1), k = Math.min(S.length - 2, Math.floor(f)); return [lerp(S[k][0], S[k + 1][0], f - k), lerp(S[k][1], S[k + 1][1], f - k)]; });
    }
    const e = 1 - box * 0.72, base = this.count, n = V.length;
    const chord = _w.subVectors(V[n - 1], V[0]).normalize();
    const side = ref ? new THREE.Vector3(...ref) : Math.abs(chord.x) > 0.8 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const rings = [];
    for (let i = 0; i < n; i++) {
      _t.subVectors(V[Math.min(n - 1, i + 1)], V[Math.max(0, i - 1)]).normalize();
      _a.copy(side).addScaledVector(_t, -side.dot(_t)).normalize();
      _u.crossVectors(_t, _a);
      const ring = [];
      for (let k = 0; k < sides; k++) {
        const q = ((k + turn) / sides) * Math.PI * 2, c = Math.cos(q), s = Math.sin(q);
        const cx = Math.sign(c) * Math.abs(c) ** e, sy = Math.sign(s) * Math.abs(s) ** e;
        const x = cx * R[i][0], y = sy * R[i][1];
        const nx = Math.sign(c) * Math.abs(c) ** (2 - e) / R[i][0], ny = Math.sign(s) * Math.abs(s) ** (2 - e) / R[i][1];
        ring.push([V[i].x + _a.x * x + _u.x * y, V[i].y + _a.y * x + _u.y * y, V[i].z + _a.z * x + _u.z * y, _a.x * nx + _u.x * ny, _a.y * nx + _u.y * ny, _a.z * nx + _u.z * ny]);
      }
      rings.push(ring);
      for (const v of ring) this.vertex(...v, paint);
      if (i) for (let k = 0; k < sides; k++) { const p = base + (i - 1) * sides, q = p + sides, j = (k + 1) % sides; this.quad(p + k, p + j, q + j, q + k); }
    }
    if (caps) for (const [i, s] of [[0, -1], [n - 1, 1]]) {
      _t.subVectors(V[Math.min(n - 1, i + 1)], V[Math.max(0, i - 1)]).normalize().multiplyScalar(s);
      const b = this.count;
      for (const v of rings[i]) this.vertex(v[0], v[1], v[2], _t.x, _t.y, _t.z, paint);
      for (let k = 1; k < sides - 1; k++) s < 0 ? this.face(b, b + k + 1, b + k) : this.face(b, b + k, b + k + 1);
    }
    return this;
  }

  /**
   * A body of revolution round the axle line (x) at the centre [y, z]: `profile` [[x, r], …] from the right to the left
   * over the outside (faces look away from the line); `soft`: one skin with rounded normals, else a face a segment.
   * `shade(i)`: the tyre's side coordinate
   */
  ring([cy, cz], profile, paint, { seg = 16, soft = false, shade = null, from = 0, to = 1 } = {}) {
    const whole = to - from >= 1, cols = whole ? seg : seg + 1;
    const nOf = (i) => { const a = profile[Math.max(0, i - 1)], b = profile[Math.min(profile.length - 1, i + 1)]; return [-(b[1] - a[1]), b[0] - a[0]]; };
    const skin = (pts, ns, shades) => {
      const base = this.count, m = pts.length;
      for (let k = 0; k < cols; k++) {
        const q = (from + (k / seg) * (to - from)) * Math.PI * 2, c = Math.cos(q), s = Math.sin(q);
        pts.forEach(([x, r], i) => this.vertex(x, cy + s * r, cz + c * r, ns[i][0], s * ns[i][1], c * ns[i][1], paint, shades ? shades[i] : null));
      }
      for (let k = 0; k < seg; k++) for (let i = 0; i < m - 1; i++) {
        const p = base + k * m + i, q = base + ((k + 1) % cols) * m + i;
        this.quad(p, p + 1, q + 1, q);
      }
    };
    const sh = shade ? profile.map((_, i) => shade(i)) : null;
    if (soft) skin(profile, profile.map((_, i) => nOf(i)), sh);
    else for (let i = 0; i < profile.length - 1; i++) {
      const a = profile[i], b = profile[i + 1], n = [-(b[1] - a[1]), b[0] - a[0]];
      skin([a, b], [n, n], sh ? [sh[i], sh[i + 1]] : null);
    }
    return this;
  }

  /** A box, turned by `rx` about its own middle */
  box([w, h, d], [x, y, z], paint, rx = 0, ry = 0) {
    const cr = Math.cos(rx), sr = Math.sin(rx), cw = Math.cos(ry), sw = Math.sin(ry);
    const rot = (p) => { const y1 = p[1] * cr - p[2] * sr, z1 = p[1] * sr + p[2] * cr; return [p[0] * cw + z1 * sw, y1, -p[0] * sw + z1 * cw]; };
    for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]]) {
      const b = this.count, N = rot(n);
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = rot([0, 1, 2].map((k) => ((n[k] + u[k] * s + v[k] * t) * [w, h, d][k]) / 2));
        this.vertex(x + p[0], y + p[1], z + p[2], ...N, paint);
      }
      this.quad(b, b + 1, b + 2, b + 3);
    }
    return this;
  }

  /** The saddle: lofted across, seen from above a nose widening to its back; `top` [y, z] of its middle */
  saddle([y, z], n) {
    const rows = n > 1 ? [[0.145, 0.018, -0.006], [0.12, 0.024, 0], [0.05, 0.03, -0.004], [-0.02, 0.046, -0.006], [-0.07, 0.07, 0.004], [-0.11, 0.074, 0.012], [-0.135, 0.056, 0.012]]
      : [[0.14, 0.02, -0.004], [0.02, 0.034, -0.005], [-0.07, 0.07, 0.004], [-0.135, 0.06, 0.012]];
    const cols = n > 1 ? [[-1, -0.03], [-0.97, -0.013], [-0.6, -0.002], [0, -0.004], [0.6, -0.002], [0.97, -0.013], [1, -0.03]] : [[-1, -0.03], [-0.8, -0.005], [0.8, -0.005], [1, -0.03]];
    const base = this.count, m = cols.length;
    rows.forEach(([dz, half, dy]) => cols.forEach(([k, h]) => this.vertex(k * half, y + dy + h, z + dz, k * k * Math.sign(k) * 0.9, 1 - 0.75 * k * k, 0.0001, P.saddle)));
    for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < m - 1; k++) { const p = base + i * m + k; this.quad(p, p + 1, p + m + 1, p + m); }
    // (its underside)
    const u = this.count;
    rows.forEach(([dz, half, dy]) => [-1, 1].forEach((k) => this.vertex(k * half, y + dy - 0.03, z + dz, 0, -1, 0, P.matt)));
    for (let i = 0; i < rows.length - 1; i++) this.quad(u + i * 2, u + i * 2 + 2, u + i * 2 + 3, u + i * 2 + 1);
    return this;
  }

  /** A knob of a tyre: 8 vertices, 5 faces, at the angle q, x across */
  knob([cy, cz], q, x, r, [w, l, h], out) {
    const c = Math.cos(q), s = Math.sin(q), base = this.count;
    for (const top of [0, 1]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const k = top ? 0.82 : 1.1, R = r + (top ? h : -0.004), X = x + a * w * k * 0.5 + (top ? out * h : 0), T = b * l * k * 0.5;
      this.vertex(X, cy + s * R + c * T, cz + c * R - s * T, a * 0.6 + out, s + c * b * 0.6, c - s * b * 0.6, P.knob);
    }
    const f = (i, j) => { this.quad(base + i, base + j, base + j + 4, base + i + 4); };
    f(0, 1); f(2, 3); // (its two ends, and the sides one can see)
    if (out >= 0) f(1, 2);
    if (out <= 0) f(3, 0);
    this.quad(base + 4, base + 5, base + 6, base + 7);
    return this;
  }
}

// --- The shared parts ---------------------------------------------------------------------------------------------------------
// `lv`: 2 the player's (3 on a desktop), 1 the traffic near, 0 far
const pick = (lv, far, near, full, fine = full) => [far, near, full, fine][lv];

/** A wheel at its axle: tyre (knobs on the mountain bike's), rim, spokes, hub, the brake's disc */
function wheel(k, lv, m, w, part, { knobs = false, disc = 0.082, dark = false } = {}) {
  k.part = part;
  const c = [w.r, w.z], seg = pick(lv, 10, 26, 32, 42), h = w.half;
  if (lv === 0) { // (a hoop with three sides)
    const inner = w.r - h * 1.7 - w.rim * 0.9;
    k.ring(c, [[-h, inner], [0, w.r], [h, inner], [-h, inner]], P.rubber, { seg, soft: true });
    return;
  }
  // the tyre, from bead to bead over the tread
  const n = knobs ? 5 : pick(lv, 3, 3, 5, 7), R = w.r - (knobs ? 0.005 : 0), arc = Array.from({ length: n + 1 }, (_, i) => { const q = -2.05 + (i / n) * 4.1; return [Math.sin(q) * h * 1.02, R - h + Math.cos(q) * h]; });
  k.ring(c, arc, P.tyre, { seg, soft: true, shade: (i) => Math.abs((i / n) * 2 - 1) });
  // the rim: its walls and the bed the spokes run to
  const o = R - h * 1.46, i = o - w.rim, e = h * 0.84;
  k.ring(c, lv > 1 ? [[e, o + 0.006], [e * 0.94, i], [-e * 0.94, i], [-e, o + 0.006]] : [[e, o + 0.006], [e * 0.7, i], [-e * 0.7, i], [-e, o + 0.006]], P.rim, { seg, soft: false });
  if (knobs) {
    const rows = lv > 2 ? 32 : 24, q0 = (Math.PI * 2) / rows;
    for (let r = 0; r < rows; r++) {
      const a = r * q0, pair = r % 2;
      for (const s of [-1, 1]) {
        if (pair || s > 0) k.knob(c, a, pair ? s * 0.0118 : 0, R - 0.0005, [pair ? 0.011 : 0.019, 0.021, 0.0055], 0);
        k.knob(c, a + q0 * 0.5, s * h * 0.86, R - h * 0.4, [0.012, 0.019, 0.007], s * 0.9);
      }
    }
  }
  // spokes, crossed, from the flanges to the rim (ribbons on the traffic's: its material shows both sides)
  const spokes = pick(lv, 0, 20, 24, 28), paint = dark ? P.darkSpoke : P.spoke, fl = 0.022;
  for (let s = 0; s < spokes; s++) {
    const sd = s % 2 ? 1 : -1, q1 = (s / spokes) * Math.PI * 2, q0 = q1 + (s % 4 < 2 ? 1.15 : -1.15);
    const a = [sd * 0.026, c[0] + Math.sin(q0) * fl, c[1] + Math.cos(q0) * fl], b = [sd * 0.004, c[0] + Math.sin(q1) * (i + 0.002), c[1] + Math.cos(q1) * (i + 0.002)];
    if (lv > 1) k.tube([a, b], 0.0012, paint, { sides: 3 });
    else {
      const dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dy, dz), ty = (-dz / l) * 0.0016, tz = (dy / l) * 0.0016, v = k.count;
      for (const [p, g] of [[a, -1], [a, 1], [b, 1], [b, -1]]) k.vertex(p[0], p[1] + ty * g, p[2] + tz * g, 1, 0, 0, paint);
      k.quad(v, v + 1, v + 2, v + 3);
    }
  }
  k.ring(c, [[-0.05, 0.006], [-0.05, 0.014], [-0.026, 0.025], [0.026, 0.025], [0.05, 0.016], [0.05, 0.006]], P.black, { seg: pick(lv, 0, 6, 9, 10) });
  // the disc on the left, a ring on its spider
  const rs = pick(lv, 0, 14, 22, 28);
  k.ring(c, [[0.0455, disc - 0.02], [0.0455, disc], [0.0475, disc], [0.0475, disc - 0.02]], P.rotor, { seg: rs });
  if (lv > 1) for (let s = 0; s < 6; s++) { const q = (s / 6) * Math.PI * 2; k.tube([[0.0465, c[0] + Math.sin(q) * 0.016, c[1] + Math.cos(q) * 0.016], [0.0465, c[0] + Math.sin(q + 0.45) * (disc - 0.017), c[1] + Math.cos(q + 0.45) * (disc - 0.017)]], [0.001, 0.004], P.steel, { sides: 4 }); }
}

/** Cassette, chain, chainring, cranks and pedals on the right, the derailleur under the axle */
function drivetrain(k, lv, m, { ring = 0.078, big = 0.062, gears = true, brightCogs = true } = {}) {
  const [by, bz] = m.bracket, ry = m.rear.r, rz = m.rear.z, swing = m.swing ? PART.SWING : PART.FRAME;
  if (lv === 0) {
    for (const s of [1, -1]) { k.part = PART.CRANK; k.tube([[s * 0.08, by, bz], [s * 0.09, by - s * CRANK, bz]], 0.012, P.black, { sides: 3 }); }
    return;
  }
  const cx = -0.052; // (the chain's line)
  k.part = PART.REAR_WHEEL;
  const steps = pick(lv, 0, 2, 4, 5), prof = [[-0.064, 0.012]];
  for (let i = 0; i < steps; i++) { const r = lerp(0.026, big, (i / (steps - 1)) ** 1.25), x = lerp(-0.064, -0.032, i / (steps - 1)); prof.push([x, r], [x + (lv > 1 ? 0.0022 : 0.012), r]); if (i < steps - 1 && lv > 1) prof.push([x + 0.0022, r - 0.006]); }
  prof.push([prof[prof.length - 1][0], 0.012]);
  k.ring([ry, rz], prof, brightCogs ? P.cog : P.darkCog, { seg: pick(lv, 0, 10, 16, 20) });
  // chainring, its arms, the cranks
  k.part = PART.CRANK;
  k.ring([by, bz], [[cx - 0.002, ring - 0.014], [cx - 0.002, ring], [cx + 0.002, ring], [cx + 0.002, ring - 0.014]], P.darkCog, { seg: pick(lv, 0, 14, 24, 30) });
  if (lv > 1) for (let s = 0; s < 4; s++) { const q = (s / 4) * Math.PI * 2 + 0.4; k.tube([[cx, by + Math.sin(q) * 0.015, bz + Math.cos(q) * 0.015], [cx, by + Math.sin(q) * (ring - 0.01), bz + Math.cos(q) * (ring - 0.01)]], [0.003, 0.012], P.black, { sides: 4 }); }
  for (const s of [1, -1]) {
    k.part = PART.CRANK;
    k.tube([[s * 0.078, by + s * 0.012, bz], [s * 0.086, by - s * 0.06, bz], [s * 0.094, by - s * (CRANK + 0.012), bz]], [[0.008, 0.017], [0.007, 0.013], [0.007, 0.012]], P.black, { sides: lv > 1 ? 8 : 4, box: 0.5, caps: true });
    if (lv > 1) k.ring([by, bz], s > 0 ? [[0.07, 0.016], [0.09, 0.014], [0.09, 0.004]] : [[-0.09, 0.004], [-0.09, 0.014], [-0.07, 0.016]], P.black, { seg: 10 });
    k.part = s > 0 ? PART.PEDAL_L : PART.PEDAL_R;
    const y = by - s * CRANK;
    if (lv > 1) {
      k.box([0.094, 0.013, 0.03], [s * (PEDAL_X + 0.012), y, bz], P.black);
      for (const e of [-1, 1]) { k.box([0.094, 0.018, 0.012], [s * (PEDAL_X + 0.012), y, bz + e * 0.042], P.matt); if (m === EBIKE || m === CARGO) k.box([0.05, 0.01, 0.002], [s * (PEDAL_X + 0.012), y, bz + e * 0.049], P.amber); }
      for (const e of [-1, 0, 1]) k.box([0.008, 0.014, 0.09], [s * (PEDAL_X + 0.012) + e * 0.043, y, bz], P.matt);
    } else k.box([0.09, 0.018, 0.08], [s * PEDAL_X, y, bz], P.matt);
  }
  // the chain: over the cog, down past the derailleur's two wheels, back to the ring (its links run in the material)
  const g = gears ? 0.045 : 0.03, up = Math.atan2(ring - g, bz - rz);
  const J1 = [ry - 0.088, rz + 0.012], J2 = [ry - 0.158, rz - 0.024 + (gears ? 0.03 : 0)], j = 0.02;
  const over = (q, r, c) => [cx, c[0] + Math.sin(q) * r, c[1] + Math.cos(q) * r];
  const top = [over(Math.PI / 2 + up, ring, [by, bz]), over(Math.PI / 2 + up, g, [ry, rz])];
  k.part = swing;
  const band = { sides: lv > 1 ? 4 : 3, turn: lv > 1 ? 0.5 : 0 }, th = lv > 1 ? [0.0035, 0.005] : [0.004, 0.005];
  const low = Math.PI * 1.5 - 0.1;
  if (gears) {
    k.tube([...top, ...(lv > 1 ? [over(2.6, g, [ry, rz]), over(3.3, g, [ry, rz]), over(4.0, g, [ry, rz])] : [over(3.3, g, [ry, rz])]), over(0.2, j, J1), over(-0.5, j, J1), over(2.6, j, J2), over(3.6, j, J2), over(4.6, j, J2), over(low, ring, [by, bz])], th, P.chain, band);
    k.tube([[-0.07, ry - 0.012, rz - 0.004], [-0.074, ry - 0.05, rz + 0.004], [-0.062, J1[0], J1[1]]], [[0.01, 0.012], [0.011, 0.013], [0.008, 0.012]], P.black, { sides: pick(lv, 0, 4, 8), caps: lv > 1 });
    k.tube([[-0.06, ...J1], [-0.06, ...J2]], [0.004, 0.011], P.black, { sides: 4, caps: lv > 1 });
    if (lv > 1) for (const J of [J1, J2]) k.ring(J, [[cx - 0.004, 0.004], [cx - 0.004, 0.018], [cx + 0.004, 0.018], [cx + 0.004, 0.004]], P.matt, { seg: 12 });
  } else {
    k.tube([...top, over(2.6, g, [ry, rz]), over(3.2, g, [ry, rz]), over(4.0, g, [ry, rz]), over(low, g, [ry, rz]), over(low, ring, [by, bz])], th, P.chain, band);
  }
  if (lv > 1) k.tube([over(1.6, ring, [by, bz]), ...[1.1, 0.6, 0, -0.6, -1.1, -1.6].map((q) => over(q, ring, [by, bz]))], th, P.chain, band);
}

/** Handlebar, stem, grips, levers, and on the e-bikes the display, the bell and the hoses */
function cockpit(k, lv, m, { display = false, tape = false, hoses = true, barR = 0.0125 } = {}) {
  k.part = PART.BARS;
  const sides = pick(lv, 3, 5, 7, 8), B = m.bars;
  if (lv === 0) {
    k.tube([[-B[7][0], B[7][1], B[7][2]], [0, B[0][1], B[0][2]], [B[7][0], B[7][1], B[7][2]]], 0.014, P.matt, { sides: 3 });
    return;
  }
  k.tube(m.stem.map((p) => at(p)), [[0.019, 0.019], [0.02, 0.02], [0.018, 0.016]], P.black, { sides: lv > 1 ? 10 : 5, caps: true, smooth: lv > 1 ? 1 : 0 });
  if (lv > 1) k.ring(m.stem[2], [[-0.026, 0.004], [-0.026, 0.02], [0.026, 0.02], [0.026, 0.004]], P.black, { seg: 12 });
  const G = m.gripFrom;
  for (const s of [1, -1]) {
    const X = (p) => [p[0] * s, p[1], p[2]];
    k.tube(B.slice(0, G + 1).map(X), barR, P.black, { sides, ref: [0, 0, 1] });
    k.tube(B.slice(G).map(X), tape ? 0.0155 : 0.0165, P.grip, { sides, ref: tape ? [1, 0, 0] : [0, 0, 1], caps: true });
    // (always one of each: the kinds of the traffic have the same points; G differs, so the bar's two pieces share 9)
    if (lv > 1 && !tape) k.ring([B[7][1], B[7][2]], s > 0 ? [[B[7][0] - 0.004, 0.0175], [B[7][0] + 0.004, 0.0175], [B[7][0] + 0.004, 0.003]] : [[-B[7][0] - 0.004, 0.003], [-B[7][0] - 0.004, 0.0175], [-B[7][0] + 0.004, 0.0175]], P.black, { seg: 10 });
    k.tube(m.clamp.map(X), tape ? [[0.014, 0.017], [0.013, 0.02]] : 0.0185, tape ? P.grip : P.black, { sides: lv > 1 ? 8 : 5, caps: true });
    k.tube(m.lever.map(X), [[0.006, 0.01], [0.005, 0.008], [0.004, 0.0065]], P.black, { sides: 4, ref: [0, 0, 1], caps: lv > 1 });
    if (lv > 1 && !tape) k.tube([X([m.lever[0][0] - 0.045, m.lever[0][1] + 0.002, m.lever[0][2] - 0.004]), X(m.lever[0])], [0.009, 0.011], P.black, { sides: 8, caps: true }); // (the brake's cylinder)
  }
  if (lv > 1 && display) {
    const [, y, z] = B[0];
    k.box([0.062, 0.016, 0.082], [0, y + 0.028, z - 0.004], P.matt, 0.5);
    k.box([0.052, 0.001, 0.066], [0, y + 0.0355, z - 0.0085], P.screen, 0.5);
    k.box([0.034, 0.024, 0.03], [0.142, B[3][1] + 0.014, B[3][2] - 0.008], P.matt, 0.5); // (the assist's switch by the left hand)
    k.ring([B[2][1] + 0.022, B[2][2] + 0.004], [[-0.118, 0.004], [-0.118, 0.019], [-0.102, 0.013], [-0.102, 0.003]], P.black, { seg: 12 }); // the bell
  }
  if (lv > 1 && hoses) {
    const h = m === CARGO ? [[0.69, -0.075], [0.62, -0.08]] : m.head, o = { sides: 3, smooth: 3 };
    const L0 = m.lever[0];
    k.tube([[-L0[0] + 0.04, L0[1], L0[2]], [-L0[0] + 0.11, L0[1] - 0.012, L0[2] + 0.085], [-0.035, h[0][0] + 0.02, h[0][1] + 0.1], [-0.018, h[0][0] - 0.03, h[0][1] + 0.028]], 0.0024, P.matt, o);
    k.tube([[-L0[0] + 0.02, L0[1], L0[2]], [-L0[0] + 0.12, L0[1] - 0.03, L0[2] + 0.1], [-0.02, h[0][0] + 0.005, h[0][1] + 0.09], [-0.012, h[0][0] - 0.045, h[0][1] + 0.03]], 0.0022, P.matt, o);
    if (m !== CARGO) {
      const f = legAt(m, m.front.r + 0.1);
      k.tube([[L0[0] - 0.04, L0[1], L0[2]], [L0[0] - 0.1, L0[1] - 0.03, L0[2] + 0.1], [0.05, h[1][0] + 0.02, h[1][1] + 0.125], [m.legX + 0.012, lerp(h[1][0], m.front.r, 0.45), lerp(h[1][1], f[1], 0.45) + 0.05], [m.legX + 0.012, m.front.r + 0.1, f[1] - 0.02]], 0.0024, P.matt, o);
    }
  }
}

/** The fork: crown, stanchions, lowers with their arch (moving on it), dropouts and the brake's caliper; a rigid one */
function fork(k, lv, m, { sprung = true, stanchion = P.chrome, lowers = P.accent, legR = [0.0175, 0.021] } = {}) {
  const crown = m.head[1][0] - 0.022, axle = [m.front.r, m.front.z], fr = m.front.r + m.front.half;
  // where the lowers begin: just over the tyre
  let arch = crown; while (Math.hypot(legAt(m, arch)[0] - axle[0], legAt(m, arch)[1] - axle[1]) > m.front.r + 0.02) arch -= 0.005;
  if (lv === 0) {
    k.part = PART.STEER;
    k.tube([at(m.head[0]), at(legAt(m, crown)), at(axle)], [0.016, 0.022, 0.016], lowers, { sides: 3 });
    return;
  }
  k.part = PART.STEER;
  const c = legAt(m, crown), a = legAt(m, arch), X = m.legX;
  k.tube([[X + 0.008, ...c], [0, c[0] + 0.014, c[1] - m.legAhead * 0.7], [-X - 0.008, ...c]], [[0.018, 0.016], [0.026, 0.02], [0.018, 0.016]], P.black, { sides: lv > 1 ? 8 : 4, box: 0.4, caps: true, smooth: lv > 1 ? 1 : 0 });
  if (lv > 1) k.tube([at(m.head[1]), at([m.head[1][0] - 0.016, legAt(m, m.head[1][0] - 0.016)[1] - m.legAhead])], 0.027, P.black, { sides: 12, caps: true });
  for (const s of [1, -1]) {
    k.part = PART.STEER;
    if (lv > 1) k.tube([[s * X, c[0] + 0.022, c[1] - 0.008], [s * X, ...c], [s * X, ...legAt(m, c[0] - 0.02)]], 0.0205, P.black, { sides: 10, caps: true });
    const low = legAt(m, sprung ? arch - 0.05 : m.front.r + 0.06);
    k.tube([[s * X, ...c], [s * X, ...low]], sprung ? 0.0155 : [[0.014, 0.021], [0.011, 0.015]], sprung ? stanchion : lowers, { sides: lv > 1 ? 10 : 5 });
    k.part = PART.FORK;
    const foot = legAt(m, m.front.r + 0.012);
    k.tube([[s * X, ...legAt(m, arch - 0.004)], [s * X, ...legAt(m, arch - 0.05)], [s * X, ...foot], [s * X, axle[0] - 0.014, axle[1] - 0.004]],
      sprung ? [[legR[0] + 0.002, legR[1] + 0.001], legR, [legR[0] * 0.86, legR[1] * 0.92], [0.012, 0.018]] : [[0.012, 0.018], [0.012, 0.017], [0.011, 0.014], [0.009, 0.014]], lowers, { sides: lv > 1 ? 10 : 5, caps: true });
    if (lv > 1) k.ring(axle, s > 0 ? [[X - 0.012, 0.012], [X + 0.02, 0.011], [X + 0.02, 0.002]] : [[-X - 0.02, 0.002], [-X - 0.02, 0.011], [-X + 0.012, 0.012]], P.black, { seg: 10 });
  }
  if (sprung) {
    const q = Math.atan2(a[0] - axle[0], a[1] - axle[1]), up = [axle[0] + Math.sin(q) * (fr + 0.012), axle[1] + Math.cos(q) * (fr + 0.012)];
    k.tube([[X, ...a], [X * 0.62, ...up], [-X * 0.62, ...up], [-X, ...a]], [0.008, 0.014], lowers, { sides: lv > 1 ? 6 : 4, ref: [0, 0, 1] });
  }
  if (lv > 1) { const g = legAt(m, m.front.r + 0.085); k.box([0.034, 0.062, 0.036], [X - 0.012, g[0], g[1] - 0.034], P.black, -0.35); }
}

/** A mudguard round the wheel `w` from the angle a0 to a1 (rad, 0 ahead, a quarter turn up), its wire stays */
function mudguard(k, lv, w, a0, a1, half, stays) {
  const c = [w.r, w.z], r = w.r + 0.016, seg = pick(lv, 0, 9, 16, 20), from = a0 / (Math.PI * 2), to = a1 / (Math.PI * 2);
  const out = lv > 1 ? [[-half, r - 0.012], [-half * 0.8, r - 0.003], [0, r], [half * 0.8, r - 0.003], [half, r - 0.012]] : [[-half, r - 0.012], [0, r], [half, r - 0.012]];
  k.ring(c, out, P.black, { seg, soft: true, from, to });
  if (lv > 1) k.ring(c, out.map(([x, q]) => [x, q - 0.002]).reverse(), P.matt, { seg, soft: true, from, to });
  for (const q of stays) for (const s of [1, -1]) k.tube([[s * 0.056, c[0], c[1]], [s * half * 0.95, c[0] + Math.sin(q) * (r - 0.006), c[1] + Math.cos(q) * (r - 0.006)]], 0.0018, P.black, { sides: 3 });
}

const saddlePost = (k, lv, m, bright = false) => {
  k.part = PART.SEAT;
  const [y, z] = m.seat, [b, t] = m.seatTube, foot = [t[0] - 0.12, lerp(b[1], t[1], (t[0] - 0.12 - b[0]) / (t[0] - b[0]))];
  if (lv === 0) { k.tube([at([y - 0.01, z + 0.13]), at([y - 0.005, z - 0.13])], [[0.02, 0.016], [0.07, 0.02]], P.saddle, { sides: 3 }); return; }
  k.tube([at(foot), at([y - 0.05, z + 0.012])], [0.0145, 0.0145], P.black, { sides: lv > 1 ? 10 : 5 });
  if (lv > 1) {
    k.box([0.04, 0.022, 0.044], [0, y - 0.05, z + 0.01], bright ? P.steel : P.black);
    for (const s of [1, -1]) k.tube([[s * 0.012, y - 0.03, z + 0.115], [s * 0.022, y - 0.046, z + 0.05], [s * 0.022, y - 0.046, z - 0.045], [s * 0.034, y - 0.026, z - 0.105]], 0.0035, P.steel, { sides: 5, smooth: 1 });
  }
  k.saddle([y, z], lv);
};

// --- The e-bike, the mountain bike and the racing bike ----------------------------------------------------------------------
/** kind: 'ebike' | 'mtb' | 'road'; lv as above; `all`: the traffic's, with every part of every kind (folded where it has none) */
function buildDiamond(k, kind, lv, all = false) {
  const m = BIKES[kind], e = kind === 'ebike', x = kind === 'mtb', r = kind === 'road';
  const only = (has, fn) => { if (!has && !all) return; const f = k.fold; k.fold = f || !has; fn(); k.fold = f; };
  const paint = P.paint, S = pick(lv, 3, 6, 10, 12);
  if (lv === 0) {
    wheel(k, 0, m, m.front, PART.FRONT_WHEEL);
    wheel(k, 0, m, m.rear, PART.REAR_WHEEL);
    k.part = PART.FRAME;
    k.tube([at(m.topTube[0]), at(m.topTube[2])], m.topTubeR[1], paint, { sides: 3 });
    k.tube([at(m.downTube[0]), at(m.bracket)], [m.downTubeR[0], m.downTubeR[1]], paint, { sides: 3 });
    k.tube([at(m.bracket), at([m.seat[0] - 0.02, m.seat[1]])], 0.016, r ? paint : P.black, { sides: 3 });
    k.tube([at(m.bracket), at([m.rear.r, m.rear.z])], [0.03, 0.013], paint, { sides: 3 });
    k.tube([at(m.seatStay[0]), at([m.rear.r, m.rear.z])], [0.03, 0.011], paint, { sides: 3 });
    fork(k, 0, m, { lowers: x ? P.accent : P.black });
    cockpit(k, 0, m);
    saddlePost(k, 0, m);
    drivetrain(k, 0, m);
    k.part = PART.FRAME;
    only(e, () => k.tube([at([0.768, -0.4]), at([0.768, -0.82])], [0.055, 0.008], P.black, { sides: 3 }));
    return;
  }

  wheel(k, lv, m, m.front, PART.FRONT_WHEEL, { knobs: x && lv > 1, disc: x ? 0.098 : e ? 0.088 : 0.078, dark: r || x });
  wheel(k, lv, m, m.rear, PART.REAR_WHEEL, { knobs: x && lv > 1, disc: x ? 0.095 : e ? 0.088 : 0.07, dark: r || x });

  // --- The frame's front triangle
  k.part = PART.FRAME;
  const [ht, hb] = m.head, o = { sides: S, box: lv > 1 ? 0.35 : 0.1 };
  k.tube([at(ht), at(hb)], r ? [0.021, 0.024] : [0.028, 0.029], paint, { sides: S, caps: true });
  if (lv > 1) for (const p of [ht, hb]) k.tube([at([p[0] + (p === ht ? 0.012 : 0), p[1] - (p === ht ? 0.004 : 0)]), at([p[0] - (p === hb ? 0.01 : 0), p[1] + (p === hb ? 0.0035 : 0)])], r ? 0.0245 : 0.0305, P.black, { sides: 14, caps: true });
  k.tube(m.topTube.map((p) => at(p)), [[m.topTubeR[0] * 1.08, m.topTubeR[1] * 1.15], m.topTubeR, [m.topTubeR[0] * 0.86, m.topTubeR[1] * 0.86]], paint, { ...o, smooth: lv > 1 ? 2 : 0 });
  const [da, db] = m.downTubeR;
  k.tube(m.downTube.map((p) => at(p)), [[da * 0.8, db * 0.86], [da, db], [da, db * 0.84]], paint, { ...o, smooth: lv > 1 ? 1 : 0, caps: true });
  k.tube([at(m.seatTube[0]), at(m.seatTube[1])], r ? [0.016, 0.022] : 0.0185, paint, { ...o, caps: true });
  if (lv > 1) k.tube([at(m.seatTube[1]), at([m.seatTube[1][0] + 0.022, m.seatTube[1][1] - 0.007])], 0.021, P.black, { sides: 12, caps: true }); // (the saddle's clamp)
  // the battery let into the down tube: its black cover on the upper side (the mountain bike's: below)
  only(!r, () => {
    const [p, q] = [m.downTube[0], m.downTube[2]], dy = p[0] - q[0], dz = p[1] - q[1], l = Math.hypot(dy, dz), n = [dz / l, -dy / l], off = e ? db * 0.78 : -db * 0.8;
    const on = (t) => [lerp(q[0], p[0], t) + n[0] * off, lerp(q[1], p[1], t) + n[1] * off], mid = m.downTube[1], bow = (t) => { const b = on(t), g = 4 * t * (1 - t); const mm = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; return at([b[0] + (mid[0] - mm[0]) * g, b[1] + (mid[1] - mm[1]) * g]); };
    k.tube([bow(0.06), bow(0.5), bow(0.86)], [[da * 0.82, 0.016], [da * 0.84, 0.018], [da * 0.8, 0.012]], P.battery, { sides: lv > 1 ? 10 : 4, box: 0.6, caps: lv > 1, smooth: lv > 1 ? 1 : 0 });
  });
  // the motor between down tube and chain stays; the racing bike's bare bracket shell
  const [by, bz] = m.bracket;
  only(!r, () => {
    k.tube([at([by + 0.095, bz + 0.082]), at([by + 0.03, bz + 0.035]), at([by - 0.012, bz - 0.02]), at([by + 0.022, bz - 0.07])], [[0.036, 0.05], [0.041, 0.068], [0.04, 0.056], [0.03, 0.03]], P.battery, { ...o, caps: true, smooth: lv > 1 ? 1 : 0 });
    k.ring([by, bz], [[-0.048, 0.004], [-0.048, 0.05], [-0.04, 0.056], [0.048, 0.056], [0.056, 0.046], [0.056, 0.004]].slice(lv > 1 ? 0 : 1, 6), P.black, { seg: pick(lv, 0, 10, 24, 28) });
  });
  if (lv > 1 && x) k.tube([at([0.44, -0.14]), at([0.5, -0.196])], [0.03, 0.045], paint, o); // (the web over the motor to the seat tube)
  if (lv > 1 && !r) k.tube([at([by + 0.1, bz + 0.072]), at([by + 0.055, bz + 0.012]), at([by + 0.06, bz - 0.045])], [[0.037, 0.03], [0.036, 0.028], [0.022, 0.02]], paint, { ...o, smooth: 2 }); // (the frame reaching over the motor)
  only(r, () => k.ring([by, bz], [[-0.04, 0.004], [-0.04, 0.024], [0.04, 0.024], [0.04, 0.004]], paint, { seg: pick(lv, 0, 8, 16) }));

  // --- The rear triangle: on the mountain bike the swing arm, pushing the shock over its rocker
  k.part = x ? PART.SWING : PART.FRAME;
  const dx = x ? 0.066 : r ? 0.058 : 0.064, sp = { sides: lv > 1 ? 8 : 4, smooth: lv > 1 ? 1 : 0, box: 0.3 };
  for (const s of [1, -1]) {
    const cs = m.chainStay, ss = m.seatStay, clear = m.rear.half + 0.012;
    k.tube([[s * (x ? 0.034 : 0.026), ...cs[0]], [s * clear, ...cs[1]], [s * dx, ...cs[2]]], x ? [[0.012, 0.022], [0.011, 0.017], [0.01, 0.015]] : [[0.01, 0.016], [0.009, 0.0145], [0.008, 0.011]], paint, { ...sp, caps: lv > 1 });
    k.tube([[s * (x ? 0.036 : 0.016), ...ss[0]], [s * clear, ...ss[1]], [s * dx, ...ss[2]]], x ? [[0.01, 0.02], [0.01, 0.015], [0.009, 0.013]] : [[0.008, 0.012], [0.0075, 0.0105], [0.007, 0.009]], paint, { ...sp, caps: lv > 1 });
    if (lv > 1) {
      k.tube([[s * dx, m.rear.r + 0.034, m.rear.z + 0.018], [s * dx, m.rear.r, m.rear.z], [s * dx, m.rear.r - 0.018, m.rear.z - 0.008]], [0.0055, 0.017], paint, { sides: 6, caps: true }); // (the dropout)
      k.ring([m.rear.r, m.rear.z], s > 0 ? [[dx, 0.011], [dx + 0.01, 0.01], [dx + 0.01, 0.002]] : [[-dx - 0.01, 0.002], [-dx - 0.01, 0.01], [-dx, 0.011]], P.black, { seg: 10 });
    }
  }
  if (lv > 1) {
    k.box([0.03, 0.036, 0.055], [0.05, m.rear.r + 0.066, m.rear.z + 0.062], P.black, 0.7); // the rear brake
    k.tube([[-0.04, ...m.seatStay[0]], [0.04, ...m.seatStay[0]]], x ? 0.02 : 0.012, paint, { sides: 8, caps: true });
  }
  only(x, () => {
    // the rocker: two links from the swing arm's head to the frame's pivot, the shock's lower eye between them
    const [A, B] = MTB.shock, hinge = MTB.swing;
    for (const s of [1, -1]) k.tube([[s * 0.034, m.seatStay[0][0] + 0.004, m.seatStay[0][1]], [s * 0.032, 0.52, -0.158], [s * 0.032, hinge[0] + 0.03, hinge[1] - 0.008]], [[0.008, 0.021], [0.009, 0.025], [0.009, 0.02]], paint, { sides: lv > 1 ? 8 : 4, box: 0.4, caps: lv > 1 });
    k.part = PART.SHOCK;
    const mid = (t) => at([lerp(A[0], B[0], t), lerp(A[1], B[1], t)]);
    k.tube([mid(0), mid(0.5)], 0.0125, P.gold, { sides: lv > 1 ? 8 : 4 });
    if (lv > 1) k.tube([at([A[0] - 0.012, A[1] + 0.012]), at([A[0] - 0.062, A[1] - 0.012])], 0.0125, P.black, { sides: 10, caps: true }); // (its reservoir)
    k.part = PART.SHOCK_ROD;
    k.tube([mid(0.42), mid(0.88)], 0.0225, P.black, { sides: lv > 1 ? 12 : 5, caps: true });
    if (lv > 1) k.tube([mid(0.86), mid(1)], 0.011, P.steel, { sides: 8, caps: true });
    if (lv > 1) { k.part = PART.SWING; k.ring(hinge, [[-0.05, 0.004], [-0.05, 0.016], [0.05, 0.016], [0.05, 0.004]], P.black, { seg: 12 }); k.ring([m.seatStay[0][0], m.seatStay[0][1]], [[-0.048, 0.004], [-0.048, 0.01], [0.048, 0.01], [0.048, 0.004]], P.black, { seg: 10 }); }
  });

  fork(k, lv, m, e ? { stanchion: P.chrome, lowers: P.black } : x ? { stanchion: P.gold, lowers: P.accent, legR: [0.021, 0.026] } : { sprung: false, lowers: paint });
  if (all && r) { const f = k.fold; k.fold = true; const p = legAt(m, 0.7); k.part = PART.FORK; k.tube([at(p), at(p), at(p), at(p)], 0.01, P.black, { sides: 4, ref: [0, 0, 1] }); k.fold = f; } // (the arch it has not)
  cockpit(k, lv, m, { display: e, tape: r, hoses: !r, barR: x ? 0.0145 : 0.0125 });
  saddlePost(k, lv, m);
  drivetrain(k, lv, m, { ring: r ? 0.098 : x ? 0.068 : 0.08, big: r ? 0.062 : x ? 0.098 : 0.078});

  // --- What only the e-bike has: mudguards, carrier, lamps, the kickstand
  only(e, () => {
    const F = m.front, R = m.rear;
    k.part = PART.FRAME;
    mudguard(k, lv, R, 0.12, 3.5, 0.031, [2.55]);
    k.part = PART.FORK;
    mudguard(k, lv, F, 1.12, 3.62, 0.031, [2.95]);
    k.part = PART.FRAME;
    const y = 0.768, s4 = { sides: pick(lv, 0, 3, 5, 6) }, rr = 0.0055;
    // the carrier: a loop of tube on two bent legs a side, three bars along it
    k.tube([[0.045, y - 0.012, -0.385], [0.06, y, -0.43], [0.062, y, -0.62], [0.058, y, -0.8], [0.03, y, -0.832], [-0.03, y, -0.832], [-0.058, y, -0.8], [-0.062, y, -0.62], [-0.06, y, -0.43], [-0.045, y - 0.012, -0.385]], rr, P.black, { ...s4, ref: [0, 1, 0], smooth: lv > 1 ? 1 : 0 });
    if (lv > 1) { k.tube([[0, y, -0.42], [0, y, -0.83]], 0.0045, P.black, s4); for (const z of [-0.43, -0.6, -0.76]) k.tube([[-0.06, y, z], [0.06, y, z]], 0.0045, P.black, s4); }
    for (const s of [1, -1]) {
      k.tube([[s * 0.062, y, -0.44], [s * 0.074, 0.54, -0.545], [s * 0.074, 0.385, -0.6]], rr, P.black, { ...s4, smooth: lv > 1 ? 1 : 0 });
      k.tube([[s * 0.062, y, -0.77], [s * 0.074, 0.6, -0.665], [s * 0.074, 0.39, -0.604]], rr, P.black, { ...s4, smooth: lv > 1 ? 1 : 0 });
      if (lv > 1) k.tube([[s * 0.05, 0.705, -0.25], [s * 0.05, y - 0.015, -0.39]], 0.004, P.black, s4);
    }
    // the tail lamp under the carrier's end, the red reflector in it
    k.box([0.078, 0.036, 0.02], [0, y - 0.026, -0.836], P.black);
    k.box([0.07, 0.026, 0.008], [0, y - 0.026, -0.848], P.tail);
    // the headlamp on the fork's crown
    k.part = PART.STEER;
    const [ly, lz] = EBIKE_LAMP;
    k.tube([at([m.head[1][0] - 0.024, m.head[1][1] + 0.03]), at([ly - 0.03, lz - 0.03]), at([ly - 0.012, lz - 0.02])], [0.008, 0.004], P.black, { sides: 4 });
    k.tube([at([ly + 0.001, lz - 0.05]), at([ly, lz - 0.028]), at([ly, lz])], [[0.02, 0.012], [0.029, 0.02], [0.031, 0.022]], P.black, { sides: lv > 1 ? 14 : 6, box: 0.5, caps: true });
    k.tube([at([ly, lz - 0.004]), at([ly, lz + 0.004])], [0.026, 0.0165], P.lens, { sides: lv > 1 ? 14 : 6, box: 0.5, caps: true });
    if (lv === 1) kickstand(k, lv);
  });
  if (lv > 1) kickstand(k, lv);
}
/** The kickstand on the left chain stay, folded back along it (the other kinds have one only while they are left standing) */
function kickstand(k, lv) {
  k.part = PART.STAND;
  const [sy, sz] = STAND_AT;
  k.tube([[0.07, sy, sz], [0.086, sy, sz - 0.05], [0.092, sy + 0.004, sz - STAND_LENGTH + 0.02], [0.104, sy - 0.004, sz - STAND_LENGTH]], [[0.012, 0.014], [0.009, 0.011], [0.008, 0.009], [0.012, 0.013]], P.black, { sides: lv > 1 ? 8 : 4, caps: true });
}
const EBIKE_LAMP = [0.835, 0.49], STAND_AT = [0.33, -0.525], STAND_LENGTH = 0.31;

// --- The long john --------------------------------------------------------------------------------------------------------------
function buildCargo(k, lv) {
  const m = CARGO, paint = P.paint, fine = lv > 2, S = fine ? 9 : 7, o = { sides: S };
  wheel(k, lv, m, m.front, PART.FRONT_WHEEL, { disc: 0.075 });
  wheel(k, lv, m, m.rear, PART.REAR_WHEEL, { disc: 0.085 });
  k.part = PART.FRAME;
  // the two rails: from the bottom bracket out under the load and up to the head tube over the small wheel
  for (const s of [1, -1]) {
    k.tube([[s * 0.033, 0.31, -0.49], [s * 0.105, 0.27, -0.3], [s * 0.208, 0.25, -0.075], [s * 0.208, 0.25, 0.25], [s * 0.208, 0.25, 0.49], [s * 0.177, 0.31, 0.595], [s * 0.094, 0.48, 0.69], [s * 0.025, 0.61, 0.745]], [0.019, 0.034], paint, { sides: fine ? 10 : 8, box: 0.6, smooth: 2, caps: true });
    k.tube([[s * 0.202, 0.275, -0.055], [s * 0.202, 0.55, -0.075], [s * 0.18, 0.625, -0.09], [s * 0.08, 0.715, -0.115], [0, 0.744, -0.115]], 0.016, paint, { ...o, smooth: 2 });
    for (const z of [0.02, 0.57]) k.ring([0.255, z], s > 0 ? [[0.224, 0.007], [0.23, 0.006], [0.23, 0.001]] : [[-0.23, 0.001], [-0.23, 0.006], [-0.224, 0.007]], P.steel, { seg: 8 });
    for (const z of [0.03, 0.29, 0.56]) k.tube([[s * 0.152, 0.27, z - 0.018], [s * 0.16, 0.286, z], [s * 0.168, 0.27, z + 0.018]], 0.0028, P.steel, { sides: 5, smooth: 1 });
    const cs = m.chainStay, ss = m.seatStay;
    k.tube([[s * 0.03, ...cs[0]], [s * 0.042, ...cs[1]], [s * 0.066, ...cs[2]]], [[0.011, 0.018], [0.01, 0.016], [0.009, 0.013]], paint, { ...o, box: 0.3, smooth: 2, caps: true });
    k.tube([[s * 0.018, ...ss[0]], [s * 0.042, ...ss[1]], [s * 0.066, ...ss[2]]], [[0.009, 0.012], [0.009, 0.011], [0.008, 0.01]], paint, { ...o, smooth: 2, caps: true });
    k.tube([[s * 0.066, 0.364, -0.9], [s * 0.066, 0.332, -0.92], [s * 0.066, 0.314, -0.928]], [0.0055, 0.017], paint, { sides: 6, caps: true });
    k.ring([m.rear.r, m.rear.z], s > 0 ? [[0.066, 0.011], [0.076, 0.01], [0.076, 0.002]] : [[-0.076, 0.002], [-0.076, 0.01], [-0.066, 0.011]], P.black, { seg: 10 });
  }
  for (const z of [0.06, 0.5]) k.tube([[-0.2, 0.25, z], [0.2, 0.25, z]], [0.012, 0.016], paint, { sides: 6, ref: [0, 0, 1] });
  // the load board between the rails, the closed nose ahead of it
  k.box([0.4, 0.02, 0.68], [0, 0.26, 0.295], P.deck);
  { // (the panel between the rising rails)
    const n = 6, b = k.count;
    for (let i = 0; i <= n; i++) { const t = i / n, z = 0.515 + t * 0.215, y = 0.27 + t * 0.325, h = 0.186 * (1 - t) + 0.028 * t; for (const s of [-1, 1]) k.vertex(s * h, y, z, 0, 0.5, -0.8, P.black); }
    for (let i = 0; i < n; i++) k.quad(b + i * 2, b + i * 2 + 2, b + i * 2 + 3, b + i * 2 + 1);
    const c = k.count;
    for (let i = 0; i <= n; i++) { const t = i / n, z = 0.519 + t * 0.215, y = 0.267 + t * 0.325, h = 0.186 * (1 - t) + 0.028 * t; for (const s of [-1, 1]) k.vertex(s * h, y, z, 0, -0.5, 0.8, P.black); }
    for (let i = 0; i < n; i++) k.quad(c + i * 2, c + i * 2 + 1, c + i * 2 + 3, c + i * 2 + 2);
  }
  k.tube([at(m.seatTube[0]), at(m.seatTube[1])], 0.0205, paint, { ...o, caps: true });
  k.tube([at(m.seatTube[1]), at([m.seatTube[1][0] + 0.024, m.seatTube[1][1] - 0.007])], 0.0225, P.black, { sides: 12, caps: true });
  k.tube([[0, 0.245, -0.115], [0, 0.8, -0.115]], 0.0265, paint, { ...o, caps: true });
  k.tube([[0, 0.79, -0.115], [0, 0.812, -0.115]], 0.029, P.black, { sides: 14, caps: true });
  k.tube([[0, 0.665, -0.655], [0, 0.73, -0.115]], [0.022, 0.025], paint, o);
  k.tube([[0, 0.285, -0.53], [0, 0.262, -0.12]], [0.03, 0.024], paint, { ...o, box: 0.4 });
  k.tube([at(m.head[0]), at(m.head[1])], 0.029, paint, { ...o, caps: true });
  k.tube([at([m.head[0][0] + 0.012, m.head[0][1] - 0.005]), at(m.head[0])], 0.031, P.black, { sides: 14, caps: true });
  // battery behind the column, the motor at the bracket
  k.tube([[0, 0.335, -0.178], [0, 0.5, -0.182], [0, 0.655, -0.178]], [0.056, 0.047], P.battery, { sides: 14, box: 0.7, caps: true });
  k.tube([[0, 0.49, -0.182], [0, 0.5, -0.182]], [0.0575, 0.0485], P.matt, { sides: 14, box: 0.7 });
  k.tube([[0, 0.29, -0.405], [0, 0.27, -0.5], [0, 0.282, -0.6]], [[0.04, 0.04], [0.052, 0.066], [0.04, 0.045]], P.battery, { sides: 12, box: 0.45, caps: true, smooth: 1 });
  k.ring(m.bracket, [[-0.048, 0.004], [-0.048, 0.05], [-0.04, 0.056], [0.048, 0.056], [0.056, 0.046], [0.056, 0.004]], P.black, { seg: 24 });
  mudguard(k, lv, m.rear, 0.16, 3.45, 0.031, [2.6]);
  k.box([0.05, 0.034, 0.02], [0, 0.515, -1.21], P.black, 0.35);
  k.box([0.044, 0.026, 0.008], [0, 0.519, -1.221], P.tail, 0.35);
  k.box([0.03, 0.036, 0.055], [0.05, 0.4, -0.86], P.black, 0.7);
  // the fork, rigid, and its mudguard
  fork(k, lv, m, { sprung: false, lowers: paint });
  k.part = PART.STEER;
  mudguard(k, lv, m.front, 1.05, 3.3, 0.03, [2.7]);
  k.tube([[0, 0.55, 0.79], [0, 0.565, 0.86], [0, 0.575, 0.875]], [0.008, 0.004], P.black, { sides: 4 });
  k.tube([[0, 0.576, 0.85], [0, 0.575, 0.875], [0, 0.575, 0.9]], [[0.018, 0.011], [0.027, 0.018], [0.029, 0.02]], P.black, { sides: 14, box: 0.5, caps: true });
  k.tube([[0, 0.575, 0.896], [0, 0.575, 0.904]], [0.024, 0.015], P.lens, { sides: 14, box: 0.5, caps: true });
  k.tube([[0, 0.41, 0.81], [0.13, 0.39, 0.77]], 0.009, P.black, { sides: 7, caps: true }); // (the arm the rod pulls)
  cockpit(k, lv, m, { display: true });
  k.part = PART.BARS;
  k.tube([[0, 0.27, -0.115], [0.18, 0.27, -0.115]], 0.009, P.black, { sides: 7, caps: true });
  k.part = PART.LINK; // (from the origin a metre up; placed between its two ends)
  k.tube([[0, 0, 0], [0, 1, 0]], 0.0075, P.steel, { sides: 7 });
  saddlePost(k, lv, m, true);
  drivetrain(k, lv, m, { ring: 0.08, big: 0.066 });
  // the wide double stand under the load, folded up along the rails
  k.part = PART.STAND;
  k.tube([[-0.13, 0.19, -0.03], [0.13, 0.19, -0.03]], 0.011, P.black, { sides: 8, caps: true });
  for (const s of [1, -1]) k.tube([[s * 0.12, 0.19, -0.03], [s * 0.135, 0.183, -0.2], [s * 0.16, 0.183, -0.225]], [0.01, 0.01, 0.012], P.black, { sides: 7, caps: true });
}
const CARGO_LINK = { rear: [0.18, 0.27, -0.115], front: [0.13, 0.39, 0.77] };
const CARGO_STAND = [0.19, -0.03];

// --- Geometries ----------------------------------------------------------------------------------------------------------------
const bytes = (list) => Uint8Array.from(list, (v) => Math.round(clamp01(v) * 255));
const snorm = (list) => Int8Array.from(list, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 127));
/** surf: roughness, metalness, channel / 255, part / 255 */
const surfBytes = (list) => Uint8Array.from(list, (v, i) => (i % 4 < 2 ? Math.round(clamp01(v) * 255) : v));
const widen = (list) => { const out = new Array((list.length / 3) * 4).fill(0); for (let i = 0; i < list.length / 3; i++) for (let c = 0; c < 3; c++) out[i * 4 + c] = list[i * 3 + c]; return out; };

const FINE = QUALITY.mobile ? 2 : 3;
const geometries = new Map();
/** The geometry of one full bike (the player's): kind of BIKES */
export function bicycleGeometry(kind) {
  if (geometries.has(kind)) return geometries.get(kind);
  const k = new Kit();
  if (kind === 'cargo') buildCargo(k, FINE); else buildDiamond(k, kind, FINE);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(k.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(snorm(widen(k.nor)), 4, true));
  g.setAttribute('tint', new THREE.BufferAttribute(bytes(widen(k.tint)), 4, true));
  g.setAttribute('surf', new THREE.BufferAttribute(surfBytes(k.surf), 4, true));
  g.setIndex(new THREE.BufferAttribute(k.count > 65535 ? new Uint32Array(k.index) : new Uint16Array(k.index), 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.55, 0), 1.5);
  g.name = `Bicycle ${kind}`;
  geometries.set(kind, g);
  return g;
}

/**
 * The traffic's geometry, the three kinds in one: `position` and `surf` are the e-bike's, `kindPos` the other two's
 * positions, `kindNor` the three normals, `kindTint` the three paints (the fourth byte: the channel). Near or far.
 */
export function bikeTrafficGeometry(near) {
  const kits = BIKE_KINDS.map((kind) => { const k = new Kit(); buildDiamond(k, kind, near ? 1 : 0, true); return k; });
  const n = kits[0].count;
  if (kits.some((k) => k.count !== n || k.index.length !== kits[0].index.length)) throw new Error(`[bicycles] the kinds' shapes differ: ${kits.map((k) => k.count)}`);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(kits[0].pos, 3));
  const pos = new Float32Array(n * 6), nor = new Int8Array(n * 12), tint = new Uint8Array(n * 12), surf = new Uint8Array(n * 4);
  const N = kits.map((k) => snorm(k.nor)), T = kits.map((k) => bytes(k.tint));
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) {
      pos[i * 6 + c] = kits[1].pos[i * 3 + c]; pos[i * 6 + 3 + c] = kits[2].pos[i * 3 + c];
      kits.forEach((k, q) => { nor[i * 12 + q * 4 + c] = N[q][i * 3 + c]; tint[i * 12 + q * 4 + c] = T[q][i * 3 + c]; });
    }
    kits.forEach((k, q) => { tint[i * 12 + q * 4 + 3] = k.surf[i * 4 + 2]; });
    surf[i * 4] = Math.round(kits[0].surf[i * 4] * 255); surf[i * 4 + 1] = Math.round(kits[0].surf[i * 4 + 1] * 255); surf[i * 4 + 3] = kits[0].surf[i * 4 + 3];
  }
  const P6 = new THREE.InterleavedBuffer(pos, 6), N12 = new THREE.InterleavedBuffer(nor, 12), T12 = new THREE.InterleavedBuffer(tint, 12);
  g.setAttribute('posMtb', new THREE.InterleavedBufferAttribute(P6, 3, 0));
  g.setAttribute('posRoad', new THREE.InterleavedBufferAttribute(P6, 3, 3));
  BIKE_KINDS.forEach((kind, q) => {
    g.setAttribute(q ? `nor${q}` : 'normal', new THREE.InterleavedBufferAttribute(N12, 4, q * 4, true));
    g.setAttribute(`tint${q}`, new THREE.InterleavedBufferAttribute(T12, 4, q * 4, true));
  });
  g.setAttribute('surf', new THREE.BufferAttribute(surf, 4, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(kits[0].index), 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.55, 0), 1.2);
  return g;
}

/** A bike in one piece with its colours in the vertices, unindexed (`paint`: the frame's, hex): for a mission's own mesh */
export function plainBikeGeometry(kind, paint) {
  const k = new Kit(), c = linear(paint), pos = [], nor = [], col = [];
  buildDiamond(k, kind, 1);
  for (const i of k.index) {
    const o = i * 3, ch = k.surf[i * 4 + 2];
    pos.push(k.pos[o], k.pos[o + 1], k.pos[o + 2]);
    nor.push(k.nor[o], k.nor[o + 1], k.nor[o + 2]);
    if (ch === CH.PAINT) col.push(c.r, c.g, c.b); else if (ch === CH.TYRE || ch === CH.ACCENT) col.push(0.015, 0.015, 0.016); else col.push(k.tint[o], k.tint[o + 1], k.tint[o + 2]);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  return g;
}

// --- The material ----------------------------------------------------------------------------------------------------------------
/**
 * Colour, roughness, metalness and glow from what the vertex says. `tint` vec3, `ch` the channel, `surf`; paint & accent:
 * the bike's colours; lamp: 0 dark .. 1 lit by day .. more at night; brake 0..1; run: the chain's way (m); wheel: where on
 * a wheel the fragment is ([radius, angle]), null in the traffic
 */
function paintBike(mat, { tint, ch, surf, paint, accent, lamp, brake, run, wheel, stripe }) {
  const is = (c) => float(1).sub(clamp(abs(ch.sub(c)), 0, 1));
  const plain = tint.mul(is(CH.PLAIN).add(is(CH.FRONT_LAMP)).add(is(CH.TAIL_LAMP)).add(is(CH.ROTOR)).add(is(CH.COG)).add(is(CH.CHAIN)).add(is(CH.SCREEN)));
  // the tyre: black, a reflecting line on the e-bikes' sides, fine grooves across the tread
  const side = tint.x;
  const line = smoothstep(0.55, 0.58, side).mul(smoothstep(0.68, 0.65, side)).mul(stripe);
  const groove = wheel ? step(0.62, fract(wheel.angle.mul(17).add(side.mul(1.6)))).mul(step(side, 0.38)).mul(0.4) : float(0);
  const tyre = mix(vec3(0.0135, 0.0135, 0.014).mul(float(1).sub(groove)), vec3(0.42, 0.43, 0.43), line);
  let base = plain.add(paint.mul(is(CH.PAINT))).add(accent.mul(is(CH.ACCENT))).add(tyre.mul(is(CH.TYRE)));
  if (wheel) {
    // the disc's holes, the cogs' teeth, the chain's links
    const holes = step(length(vec2(fract(wheel.angle.mul(36 / 6.2832)).sub(0.5).mul(1.7), fract(wheel.radius.mul(105)).sub(0.5))), 0.27);
    const teeth = step(0.55, fract(wheel.angle.mul(28 / 6.2832)));
    const links = step(0.5, fract(run.div(0.0254)));
    base = base.mul(float(1).sub(holes.mul(is(CH.ROTOR)).mul(0.86))).mul(float(1).sub(teeth.mul(is(CH.COG)).mul(0.35))).mul(float(1).sub(links.mul(is(CH.CHAIN)).mul(0.62)));
  }
  mat.colorNode = base;
  mat.roughnessNode = surf.x;
  mat.metalnessNode = surf.y;
  mat.emissiveNode = vec3(1, 0.97, 0.88).mul(is(CH.FRONT_LAMP)).mul(lamp.mul(3.2))
    .add(vec3(1, 0.03, 0.02).mul(is(CH.TAIL_LAMP)).mul(lamp.mul(0.75).add(brake.mul(1.6))))
    .add(vec3(0.42, 0.8, 0.66).mul(is(CH.SCREEN)).mul(lamp.mul(0.2).add(0.03)));
}

/** The player's bike: its parts from `rows` (three vec4 a part, a row each) */
function createBikeMaterial(rows, u, kind) {
  const m = new THREE.MeshStandardNodeMaterial();
  const surf = attribute('surf', 'vec4');
  m.positionNode = Fn(() => {
    const id = int(surf.w.mul(255).add(0.5)).mul(3).toVar();
    const a = rows.element(id).toVar(), b = rows.element(id.add(1)).toVar(), c = rows.element(id.add(2)).toVar();
    const p = positionLocal.toVar(), n = attribute('normal', 'vec4').xyz.toVar();
    normalLocal.assign(vec3(a.xyz.dot(n), b.xyz.dot(n), c.xyz.dot(n)).normalize());
    return vec3(a.xyz.dot(p).add(a.w), b.xyz.dot(p).add(b.w), c.xyz.dot(p).add(c.w));
  })();
  const spec = BIKES[kind], P0 = varying(positionGeometry, 'vBikePos');
  const id = surf.w.mul(255), ahead = float(1).sub(clamp(abs(id.sub(PART.FRONT_WHEEL)), 0, 1));
  const c = mix(vec2(spec.rear.r, spec.rear.z), vec2(spec.front.r, spec.front.z), ahead), d = P0.yz.sub(c);
  const ch = surf.z.mul(255);
  // (above the chain's line it runs forward, below it back)
  const [by, bz] = spec.bracket, mid = mix(float(spec.rear.r), float(by), clamp(P0.z.sub(spec.rear.z).div(bz - spec.rear.z), 0, 1));
  const run = P0.z.mul(step(mid, P0.y).mul(2).sub(1)).sub(u.chain);
  paintBike(m, { tint: attribute('tint', 'vec4').xyz, ch, surf, paint: u.paint, accent: u.accent, lamp: u.lamp, brake: u.brake, run, wheel: { angle: atan(d.x, d.y), radius: length(d) }, stripe: float(kind === 'ebike' || kind === 'cargo' ? 1 : 0) });
  return m;
}

// --- The player's bikes -----------------------------------------------------------------------------------------------------------
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _ax = new THREE.Vector3(1, 0, 0), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
/** A turn by `angle` about `axis` through the point `p` */
const about = (out, p, axis, angle) => { out.makeRotationAxis(axis, angle); _v.copy(p).applyMatrix4(out); return out.setPosition(p.x - _v.x, p.y - _v.y, p.z - _v.z); };

const PAINTS = { ebike: [0x1b4a3b, 0x141517], mtb: [0x77743a, 0xe8622a], road: [0xd9dbdd, 0x141517], cargo: [0xf0b400, 0x141517] };
export const STAND_LEAN = 0.09; // rad: how far the e-bike leans on its kickstand

/**
 * A bike with moving parts, one draw: { mesh, kind, frame, pose(state), setKind(kind), park(copy) }.
 * pose({ steer, spinFront, spinRear, crank, fork, shock, stand, seat, lamp, brake }): angles in rad, fork & shock how far
 * the wheels have come up (m), stand 0 folded .. 1 down, seat the saddle's lift (m), lamp 0 off, 1 at night, brake 0..1.
 * `frame` is what the rider holds on to (js/pedestrians.js PersonRig.ride), its grips turning with the bars
 */
export function createBicycle(kind = 'ebike') {
  const values = Array.from({ length: PARTS * 3 }, (_, i) => new THREE.Vector4(+(i % 3 === 0), +(i % 3 === 1), +(i % 3 === 2), 0));
  const u = { paint: uniform(new THREE.Color()), accent: uniform(new THREE.Color()), lamp: uniform(0), brake: uniform(0), chain: uniform(0) };
  const rows = uniformArray(values, 'vec4'), materials = new Map();
  const material = (k) => { if (!materials.has(k)) materials.set(k, createBikeMaterial(rows, u, k)); return materials.get(k); };
  const mesh = new THREE.Mesh(bicycleGeometry(kind), material(kind));
  mesh.name = 'Bicycle';
  mesh.userData.keepCpu = true; // (its geometry is another kind's now and then: js/gpu-memory.js leaves it alone)
  const M = Array.from({ length: PARTS }, () => new THREE.Matrix4());
  const state = { steer: 0, spinFront: 0, spinRear: 0, crank: 0, fork: 0, shock: 0, stand: 0, seat: 0, lamp: 0, brake: 0 };
  const frame = {
    seat: new THREE.Vector3(), bars: new THREE.Vector3(), bracket: new THREE.Vector3(), crankLength: CRANK, pedalHalf: PEDAL_X, gripHalf: 0.28, lean: 0.3,
    grips: [0, 1].map(() => ({ at: new THREE.Vector3(), dir: new THREE.Vector3() }))
  };
  const bike = { mesh, kind, frame, u, state, get spec() { return BIKES[this.kind]; } };
  const put = (list, m, i) => {
    const e = m.elements;
    list[i * 3].set(e[0], e[4], e[8], e[12]); list[i * 3 + 1].set(e[1], e[5], e[9], e[13]); list[i * 3 + 2].set(e[2], e[6], e[10], e[14]);
  };
  const work = (s, m, out) => {
    const cargo = m === CARGO, S = steerAxis(m), F = cargo ? forkAxis(m) : S;
    for (const x of M) x.identity();
    about(M[PART.BARS], S.p, S.up, s.steer);
    if (cargo) about(M[PART.STEER], F.p, F.up, s.steer); else M[PART.STEER].copy(M[PART.BARS]);
    // the lowers up their stanchions, the wheel in them
    M[PART.FORK].copy(M[PART.STEER]).multiply(_m.makeTranslation(F.up.x * s.fork, F.up.y * s.fork, F.up.z * s.fork));
    M[PART.FRONT_WHEEL].copy(M[PART.FORK]).multiply(about(_m, _p.set(0, m.front.r, m.front.z), _ax, s.spinFront));
    if (m.swing) {
      const P0 = _v2.set(0, m.swing[0], m.swing[1]), a = Math.asin(Math.min(0.6, s.shock / Math.abs(m.rear.z - m.swing[1])));
      about(M[PART.SWING], P0, _ax, a);
      const [A, B] = m.shock, e = new THREE.Vector3(0, B[0], B[1]).applyMatrix4(M[PART.SWING]);
      const a0 = Math.atan2(B[0] - A[0], B[1] - A[1]), a1 = Math.atan2(e.y - A[0], e.z - A[1]), len = Math.hypot(B[0] - A[0], B[1] - A[1]), now = Math.hypot(e.y - A[0], e.z - A[1]);
      about(M[PART.SHOCK], _p.set(0, A[0], A[1]), _ax, a0 - a1);
      const d = (now - len) / len;
      M[PART.SHOCK_ROD].copy(M[PART.SHOCK]).multiply(_m.makeTranslation(0, (B[0] - A[0]) * d, (B[1] - A[1]) * d));
    }
    M[PART.REAR_WHEEL].copy(M[PART.SWING]).multiply(about(_m, _p.set(0, m.rear.r, m.rear.z), _ax, s.spinRear));
    about(M[PART.CRANK], _p.set(0, m.bracket[0], m.bracket[1]), _ax, s.crank);
    // (the pedals go round and stay level)
    for (const [part, a] of [[PART.PEDAL_L, s.crank], [PART.PEDAL_R, s.crank + Math.PI]]) {
      const w = part === PART.PEDAL_L ? 1 : -1;
      M[part].makeTranslation(0, -Math.cos(a) * CRANK + w * CRANK, -Math.sin(a) * CRANK);
    }
    const [sb, st] = m.seatTube, l = Math.hypot(st[0] - sb[0], st[1] - sb[1]);
    M[PART.SEAT].makeTranslation(0, ((st[0] - sb[0]) / l) * s.seat, ((st[1] - sb[1]) / l) * s.seat);
    if (cargo) about(M[PART.STAND], _p.set(0, ...CARGO_STAND), _ax, -1.75 * s.stand);
    else {
      // (down and out to the left: the bike leans on it)
      about(M[PART.STAND], _p.set(0.07, ...STAND_AT), _ax, -1.42 * s.stand);
      M[PART.STAND].premultiply(about(_m, _p, _v2.set(0, 0, 1), 0.24 * s.stand));
      if (m !== EBIKE && s.stand < 0.05) M[PART.STAND].makeScale(0, 0, 0);
    }
    if (cargo) {
      const a = new THREE.Vector3(...CARGO_LINK.rear).applyMatrix4(M[PART.BARS]), b = new THREE.Vector3(...CARGO_LINK.front).applyMatrix4(M[PART.STEER]);
      const d = b.sub(a), len = d.length();
      M[PART.LINK].compose(a, _q.setFromUnitVectors(_v.set(0, 1, 0), d.divideScalar(len)), _v2.set(1, len, 1));
    }
    for (let i = 0; i < PARTS; i++) put(out, M[i], i);
  };
  bike.pose = (next = {}) => {
    Object.assign(state, next);
    const m = bike.spec;
    work(state, m, values);
    u.lamp.value = state.lamp; u.brake.value = state.brake;
    u.chain.value = (state.crank * 0.08) % 0.0254;
    m.bars.length && frame.grips.forEach((g, i) => {
      const w = i ? -1 : 1;
      g.at.set(m.grip.at[0] * w, m.grip.at[1], m.grip.at[2]).applyMatrix4(M[PART.BARS]);
      g.dir.set(m.grip.dir[0] * w, m.grip.dir[1], m.grip.dir[2]).transformDirection(M[PART.BARS]); // (outwards along the grip)
    });
    const [sb, st] = m.seatTube, l = Math.hypot(st[0] - sb[0], st[1] - sb[1]);
    frame.seat.set(0, m.seat[0] + ((st[0] - sb[0]) / l) * state.seat, m.seat[1] + ((st[1] - sb[1]) / l) * state.seat);
  };
  bike.setKind = (next, colours = PAINTS[next]) => {
    bike.kind = next;
    const m = bike.spec;
    mesh.geometry = bicycleGeometry(next);
    mesh.material = material(next);
    u.paint.value.copy(linear(colours[0])); u.accent.value.copy(linear(colours[1] ?? PAINTS[next][1]));
    frame.bars.set(0, m.grip.at[1], m.grip.at[2]);
    frame.gripHalf = m.grip.at[0];
    frame.bracket.set(0, m.bracket[0], m.bracket[1]);
    frame.lean = m.lean;
    bike.pose({ fork: 0, shock: 0, steer: 0 });
  };
  /** How the bars have turned, as a matrix in the bike's frame */
  bike.barsMatrix = (out) => out.copy(M[PART.BARS]);
  /** A parked copy (js/gta.js) stands on its kickstand, the bars turned a little, dark, whatever the ridden one does */
  bike.park = (copy, { kind: as = kind, paint = null } = {}) => {
    const still = values.map((v) => v.clone());
    work({ ...state, steer: 0.32, spinFront: 0.7, spinRear: 0.2, crank: 0.9, fork: 0, shock: 0, stand: 1, seat: 0 }, BIKES[as], still);
    work(state, bike.spec, values);
    const own = { lamp: uniform(0), brake: uniform(0), chain: uniform(0), paint: uniform(linear(paint ?? PAINTS[as][0])), accent: uniform(linear(PAINTS[as][1])) };
    const parked = createBikeMaterial(uniformArray(still, 'vec4'), own, as);
    copy.traverse((o) => {
      if (o.name !== 'Bicycle') return;
      o.geometry = bicycleGeometry(as);
      o.material = parked;
      o.parent.position.set(0, 0, 0);
      o.parent.rotation.set(0, 0, as === 'cargo' ? 0 : -STAND_LEAN);
    });
    return copy;
  };
  bike.setKind(kind);
  return bike;
}

/** The lamps' places for the light that shines from them, in the bike's frame: [x, y, z] */
export const bikeLamp = (kind) => (kind === 'cargo' ? [0, 0.575, 0.91] : [0, EBIKE_LAMP[0], EBIKE_LAMP[1] + 0.01]);

/** How far the saddle goes up or down for a rider `scale` (height / 1.75 m) tall */
export const seatFor = (scale) => Math.max(-0.05, Math.min(0.05, (scale - 1) * 0.86));

/**
 * Fork and shock over the ground's bumps, a spring and damper a wheel: `s` keeps their state, `y` the ground's height (m),
 * `dive`: braking (m/s²). Returns s, with fork & shock (m the wheel has come up) in it.
 */
export function stepSuspension(s, dt, y, speed, dive, travel) {
  const h = Math.min(dt, 0.05);
  if (!(h > 0)) return s;
  const vy = Number.isFinite(s.y) ? Math.max(-6, Math.min(6, (y - s.y) / h)) : 0;
  const jump = Math.max(-26, Math.min(26, (vy - (s.vy || 0)) / h)); // (how hard the ground pushes up)
  s.y = y; s.vy = vy;
  const rough = travel[0] > 0.1 ? Math.min(1, Math.abs(speed) / 9) : 0;
  s.t = (s.t || 0) + h * Math.abs(speed);
  // (a trail is rougher than the ground's grid tells: small chatter with the way ridden)
  const chatter = rough * (Math.sin(s.t * 3.1) + 0.7 * Math.sin(s.t * 7.3 + 1.7) + 0.5 * Math.sin(s.t * 13.7)) * 5;
  for (const [k, i, load] of [['fork', 0, dive * 0.55], ['shock', 1, -dive * 0.4]]) {
    if (!travel[i]) { s[k] = 0; continue; }
    const v = `${k}V`, rest = travel[i] * 0.2;
    s[k] ??= rest; s[v] ??= 0;
    const force = jump * 0.5 + load + chatter * (i ? 0.7 : 1);
    s[v] += (force - (s[k] - rest) * 190 - s[v] * 15) * h;
    s[k] += s[v] * h;
    if (s[k] < 0) { s[k] = 0; s[v] = 0; } else if (s[k] > travel[i]) { s[k] = travel[i]; s[v] = 0; }
  }
  return s;
}

// --- The traffic's bikes ----------------------------------------------------------------------------------------------------------
export const BIKE_TINTS = {
  ebike: [0x1c5a45, 0x2c2f33, 0x8d9aa3, 0xb9501c, 0x6f8a63, 0x24405f, 0xc9c6bb, 0x5b1d24],
  mtb: [0x77743a, 0x8e1c1c, 0x2b2d30, 0x1d7f93, 0xc26a18, 0x8b9094],
  road: [0xd4d6d8, 0x1a1c1f, 0x1f4f8f, 0xa81e22, 0x6fa79a, 0x8f7ab0]
};
/** The frames for the traffic's riders (js/pedestrians.js PersonRig.ride): the bars straight ahead */
export const TRAFFIC_FRAMES = BIKE_KINDS.map((kind) => {
  const m = BIKES[kind];
  return {
    seat: new THREE.Vector3(0, ...m.seat), bars: new THREE.Vector3(0, m.grip.at[1], m.grip.at[2]), gripHalf: m.grip.at[0], bracket: new THREE.Vector3(0, ...m.bracket),
    crankLength: CRANK, pedalHalf: PEDAL_X, lean: m.lean, footDown: 0, footSide: 1, look: 0,
    grips: [1, -1].map((w) => ({ at: new THREE.Vector3(m.grip.at[0] * w, m.grip.at[1], m.grip.at[2]), dir: new THREE.Vector3(m.grip.dir[0] * w, m.grip.dir[1], m.grip.dir[2]).normalize() }))
  };
});

/** The traffic's material: which kind, how far the wheels and cranks have turned and the bars are over, per instance */
function createTrafficBikeMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
  const look = attribute('bikeLook', 'vec4'), up = attribute('bikeUp', 'vec4'), fwd = attribute('bikeFwd', 'vec4');
  const kind = look.w, spin = up.w, turn = fract(fwd.w).mul(6.2832), steer = fwd.w.floor().div(100).sub(1);
  const surf = attribute('surf', 'vec4'), part = surf.w.mul(255);
  const is1 = step(0.5, kind).mul(step(kind, 1.5)), is2 = step(1.5, kind), is0 = float(1).sub(is1).sub(is2);
  const by = (f) => { const v = BIKE_KINDS.map((q) => f(BIKES[q])); return is0.mul(v[0]).add(is1.mul(v[1])).add(is2.mul(v[2])); };
  const near = (id) => float(1).sub(clamp(abs(part.sub(id)), 0, 1));
  const tint = attribute('tint0', 'vec4').mul(is0).add(attribute('tint1', 'vec4').mul(is1)).add(attribute('tint2', 'vec4').mul(is2));
  m.positionNode = Fn(() => {
    const p = positionGeometry.mul(is0).add(attribute('posMtb', 'vec3').mul(is1)).add(attribute('posRoad', 'vec3').mul(is2)).toVar();
    const n = attribute('normal', 'vec4').xyz.mul(is0).add(attribute('nor1', 'vec4').xyz.mul(is1)).add(attribute('nor2', 'vec4').xyz.mul(is2)).toVar();
    // the wheels and the cranks turn about their axles (x)
    const front = near(PART.FRONT_WHEEL), rear = near(PART.REAR_WHEEL), crank = near(PART.CRANK);
    const cy = front.mul(by((b) => b.front.r)).add(rear.mul(by((b) => b.rear.r))).add(crank.mul(by((b) => b.bracket[0])));
    const cz = front.mul(by((b) => b.front.z)).add(rear.mul(by((b) => b.rear.z))).add(crank.mul(by((b) => b.bracket[1])));
    const a = front.add(rear).mul(spin).add(crank.mul(turn)), c = cos(a), s = sin(a), dy = p.y.sub(cy), dz = p.z.sub(cz);
    p.assign(vec3(p.x, dy.mul(c).sub(dz.mul(s)).add(cy), dy.mul(s).add(dz.mul(c)).add(cz)));
    n.assign(vec3(n.x, n.y.mul(c).sub(n.z.mul(s)), n.y.mul(s).add(n.z.mul(c))));
    // the pedals go round and stay level
    const left = near(PART.PEDAL_L), pedal = left.add(near(PART.PEDAL_R)), w = left.mul(2).sub(1);
    p.addAssign(vec3(0, float(1).sub(cos(turn)).mul(w), sin(turn).negate().mul(w)).mul(CRANK).mul(pedal));
    // the steered parts about the head tube (upright is close enough here)
    const steered = front.add(near(PART.STEER)).add(near(PART.FORK)).add(near(PART.BARS));
    const q = steer.mul(steered), hz = by((b) => b.head[1][1]), ec = cos(q), es = sin(q), x0 = p.x, z0 = p.z.sub(hz);
    p.assign(vec3(x0.mul(ec).add(z0.mul(es)), p.y, z0.mul(ec).sub(x0.mul(es)).add(hz)));
    n.assign(vec3(n.x.mul(ec).add(n.z.mul(es)), n.y, n.z.mul(ec).sub(n.x.mul(es))));
    // (the material's position comes after the instancing: what the vertex moved, in the instance's frame)
    const X = cross(up.xyz, fwd.xyz), d = p.sub(positionGeometry);
    normalLocal.assign(X.mul(n.x).add(up.xyz.mul(n.y)).add(fwd.xyz.mul(n.z)).normalize());
    return positionLocal.add(X.mul(d.x)).add(up.xyz.mul(d.y)).add(fwd.xyz.mul(d.z));
  })();
  const vKind = varying(kind, 'vBikeKind');
  const accent = mix(vec3(0.008, 0.008, 0.009), vec3(0.8, 0.13, 0.025), step(0.5, vKind).mul(step(vKind, 1.5)));
  // (an e-bike has its lamps on by day too, as the law here wants it)
  const lamp = cityUniforms.uInteriorGlow.sub(0.5).mul(1.6).clamp(0.12, 1);
  paintBike(m, { tint: tint.xyz, ch: tint.w.mul(255), surf, paint: look.xyz, accent, lamp, brake: float(0), run: null, wheel: null, stripe: step(vKind, 0.5) });
  return m;
}

/**
 * The traffic's bikes: `set(near)` instanced draws, { near, far }, each { mesh, n, add(matrix, look) }, look: { tint (Color),
 * kind (0..2), spin, crank, steer }. begin() empties them, end(hideEmpty) uploads.
 */
export function createBikeTraffic(max) {
  const material = createTrafficBikeMaterial();
  const make = (near) => {
    const g = bikeTrafficGeometry(near);
    const look = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    g.setAttribute('bikeLook', look);
    const axes = new THREE.InstancedInterleavedBuffer(new Float32Array(max * 8), 8);
    g.setAttribute('bikeUp', new THREE.InterleavedBufferAttribute(axes, 4, 0));
    g.setAttribute('bikeFwd', new THREE.InterleavedBufferAttribute(axes, 4, 4));
    const mesh = new THREE.InstancedMesh(g, material, max);
    mesh.name = near ? 'Bikes near' : 'Bikes far';
    mesh.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0));
    mesh.count = 1; // (until the first updates: an empty set is hidden)
    mesh.frustumCulled = false;
    mesh.castShadow = near;
    mesh.receiveShadow = true;
    return { mesh, look, axes, n: 0 };
  };
  const sets = [make(true), make(false)], TAU = Math.PI * 2, wrap = (a) => (((a % TAU) + TAU) % TAU) / TAU;
  return {
    sets, meshes: sets.map((s) => s.mesh),
    begin() { for (const s of sets) s.n = 0; },
    add(near, matrix, { tint, kind, spin, crank, steer = 0 }) {
      const s = sets[near ? 0 : 1], k = s.n++, e = matrix.elements;
      s.mesh.setMatrixAt(k, matrix);
      s.look.setXYZW(k, tint.r, tint.g, tint.b, kind);
      // (one number for two: the bars in hundredths of a radian before the point, the cranks' turn behind it)
      s.axes.array.set([e[4], e[5], e[6], spin % TAU, e[8], e[9], e[10], Math.round((steer + 1) * 100) + Math.min(0.9999, wrap(crank))], k * 8);
    },
    end(hideEmpty, flag) {
      for (const { mesh, look, axes, n } of sets) {
        mesh.visible = n > 0 || !hideEmpty;
        if (n === 0) continue;
        mesh.count = n;
        flag(mesh.instanceMatrix, n);
        flag(look, n);
        axes.clearUpdateRanges();
        axes.addUpdateRange(0, n * 8);
        axes.needsUpdate = true;
      }
    }
  };
}
