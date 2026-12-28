// js/character/hockey-stick.js
// An ice hockey player's stick and a goalie's, for the match and the studio: a flat shaft with bevelled edges and its print, the grip wound
// with tape up to the knob, a curved blade with its tape in turns and the toe bare. In the measures of the rule book (shaft 3 x 2.5 cm,
// blade 32 x 7.5 cm at most). One mesh each, colours in the vertices. The heel is at the origin, the shaft runs along +z, the blade towards +x
// and down by its lie, its hollow side is +y.
import * as THREE from 'three/webgpu';

const { sin, cos, min, max, hypot } = Math;
const BLACK = 0x15161a, WHITE = 0xf1f0ea, GOLD = 0xe8b923, TAPE = 0xe9e6dc, SEAM = 0xaaa698, WRAP = 0x1b1c20, WRAP2 = 0x303238;
export const LIE = 0.8, GOALIE_LIE = 1.05; // rad: how steep the shaft stands with the blade flat on the ice
const LONG = 1.38; // m, heel to knob

/** The corners of a bevelled a x b section */
const section = (a, b) => { const x = a / 2, y = b / 2, c = min(a, b) * 0.28; return [[x, y - c], [x - c, y], [c - x, y], [-x, y - c], [-x, c - y], [c - x, -y], [x - c, -y], [x, c - y]]; };

class Shape {
  constructor() { this.at = []; this.col = []; this.c = new THREE.Color(); }
  tri(a, b, c, hex) { this.at.push(...a, ...b, ...c); this.c.setHex(hex); for (let i = 0; i < 3; i++) this.col.push(this.c.r, this.c.g, this.c.b); }
  quad(a, b, c, d, hex) { this.tri(a, b, c, hex); this.tri(a, c, d, hex); }
  /** A length of shaft from z0 (section a0 x b0) to z1 */
  tube(z0, a0, b0, z1, a1, b1, hex) {
    const p = section(a0, b0), q = section(a1, b1);
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; this.quad([...p[i], z0], [...p[j], z0], [...q[j], z1], [...q[i], z1], hex); }
  }
  cap(z, a, b, hex) { const p = section(a, b); for (let i = 1; i < 7; i++) this.tri([...p[0], z], [...p[i], z], [...p[i + 1], z], hex); }
  /** Tape wound round the shaft from z0 to z1, a turn every `pitch`, the edge of each turn to be seen */
  wound(z0, z1, a, b, pitch) {
    const p = section(a, b), w = section(a + 0.0016, b + 0.0016), turns = Math.round((z1 - z0) / pitch) - 1, at = (s, n, f) => [...s[n % 8], z0 + (n / 8 + f) * pitch];
    this.tube(z0, a, b, z1, a, b, SEAM);
    for (let n = 0; n < turns * 8; n++) this.quad(at(w, n, 0), at(w, n + 1, 0), at(p, n + 1, 0.84), at(p, n, 0.84), TAPE);
  }
  /** The print: `bars` [z, length, height, colour] on both flat sides of the shaft */
  print(bars, y) { for (const s of [1, -1]) for (const [z, l, h, hex] of bars) { const a = [-h / 2 * s, s * y, z], b = [-h / 2 * s, s * y, z + l], c = [h / 2 * s, s * y, z + l], d = [h / 2 * s, s * y, z]; this.quad(a, b, c, d, hex); } }
  blade(lie, long, high, bend, tapes) {
    const A = [sin(lie), -cos(lie)], U = [cos(lie), sin(lie)], put = (s, h, y) => [A[0] * s + U[0] * h, y, A[1] * s + U[1] * h];
    // (the outline: the heel round, a little higher towards the toe, the toe round)
    const edge = (s) => { const k = max(0, s) / long, toe = max(0, (k - 0.84) / 0.16), r = Math.sqrt(max(0, 1 - toe * toe)), heel = max(0, (0.03 - s) / 0.045), top = high * (0.8 + 0.2 * k), mid = top * 0.54; return [mid - mid * r + 0.012 * heel * heel, mid + (top - mid) * r]; };
    const side = (s) => bend * (max(0, s) / long) ** 2, N = tapes + 3, from = -0.012;
    for (let i = 0; i < N; i++) {
      const s0 = from + (long - from) * (i / N), s1 = from + (long - from) * ((i + 1) / N), taped = i > 0 && i < N - 2, t0 = taped ? 0.0052 : 0.0036, t1 = taped ? 0.0042 : 0.0036, hex = !taped ? (i ? GOLD : BLACK) : i % 2 ? WRAP : WRAP2;
      const [l0, h0] = edge(s0), [l1, h1] = edge(s1), y0 = side(s0), y1 = side(s1);
      this.quad(put(s0, l0, y0 + t0), put(s0, h0, y0 + t0), put(s1, h1, y1 + t1), put(s1, l1, y1 + t1), hex);
      this.quad(put(s0, h0, y0 - t0), put(s0, l0, y0 - t0), put(s1, l1, y1 - t1), put(s1, h1, y1 - t1), hex);
      this.quad(put(s0, h0, y0 + t0), put(s0, h0, y0 - t0), put(s1, h1, y1 - t1), put(s1, h1, y1 + t1), hex);
      this.quad(put(s0, l0, y0 - t0), put(s0, l0, y0 + t0), put(s1, l1, y1 + t1), put(s1, l1, y1 - t1), hex);
    }
  }
  /** The end of the grip: a roll of tape */
  knob(z, a, b) { this.tube(z - 0.036, a, b, z - 0.026, a + 0.011, b + 0.011, TAPE); this.tube(z - 0.026, a + 0.011, b + 0.011, z - 0.006, a + 0.011, b + 0.011, WHITE); this.tube(z - 0.006, a + 0.011, b + 0.011, z, a + 0.003, b + 0.003, TAPE); this.cap(z, a + 0.003, b + 0.003, TAPE); }
  done() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals(); return g;
  }
}
const LETTERS = [0.012, 0.02, 0.009, 0.016, 0.02, 0.011, 0.018]; // (the maker's name, as much of it as can be seen)
export function stickGeometry() {
  const s = new Shape(), a = 0.031, b = 0.022;
  s.tube(0.018, 0.028, 0.012, 0.1, 0.027, 0.018, BLACK); s.tube(0.1, 0.027, 0.018, 0.2, a, b, GOLD); s.tube(0.2, a, b, 0.44, a, b, BLACK);
  s.tube(0.44, a, b, 0.7, a, b, WHITE); s.tube(0.7, a, b, 0.725, a, b, GOLD); s.tube(0.725, a, b, 1.13, a, b, BLACK);
  let z = 0.475; s.print([...LETTERS.map((l, i) => { const bar = [z, l, i % 3 === 1 ? 0.011 : 0.016, BLACK]; z += l + 0.009; return bar; }), [0.63, 0.045, 0.018, GOLD], [0.27, 0.11, 0.004, WHITE], [0.8, 0.2, 0.004, GOLD]], b / 2 + 0.0008);
  s.wound(1.13, LONG - 0.03, a + 0.002, b + 0.002, 0.024); s.knob(LONG, a + 0.002, b + 0.002);
  s.blade(LIE, 0.31, 0.074, 0.018, 9);
  return s.done();
}
export function goalieStickGeometry() {
  const s = new Shape(), a = 0.028, b = 0.022;
  s.tube(0.02, 0.06, 0.018, 0.08, 0.088, 0.024, WHITE); s.tube(0.08, 0.088, 0.024, 0.56, 0.088, 0.024, WHITE); s.tube(0.56, 0.088, 0.024, 0.66, a, b, WHITE); s.tube(0.66, a, b, 0.98, a, b, WHITE);
  s.print([[0.1, 0.05, 0.05, GOLD], [0.45, 0.02, 0.05, GOLD], [0.49, 0.01, 0.05, GOLD], [0.18, 0.05, 0.05, BLACK], [0.25, 0.03, 0.05, BLACK], [0.3, 0.06, 0.05, BLACK], [0.38, 0.035, 0.05, BLACK]], 0.0128);
  s.wound(0.98, 1.12, a + 0.002, b + 0.002, 0.024); s.knob(1.15, a + 0.002, b + 0.002);
  s.blade(GOALIE_LIE, 0.38, 0.092, 0.014, 10);
  return s.done();
}
export const stickMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide, emissive: 0x2a2824, emissiveIntensity: 0.4 });

const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _o = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
/** Which way the blade points, level: on from the shaft, away from who holds it; (fx, fz) with the shaft upright */
export function bladeWay(heel, top, fx, fz, out) { const x = heel.x - top.x, z = heel.z - top.z, l = hypot(x, z), k = min(1, l / 0.12); out.set(l ? (x / l) * k + fx * (1 - k) : fx, 0, l ? (z / l) * k + fz * (1 - k) : fz); return out.normalize(); }
/** `m` for a stick with its heel at `heel` and the shaft through `top`. On the ice (`ice`: its height) the blade lies flat, whatever the reach */
export function layStick(m, heel, top, fx, fz, ice, lie = LIE) {
  _z.subVectors(top, heel).normalize(); bladeWay(heel, top, fx, fz, _o);
  _y.crossVectors(UP, _o); _x.crossVectors(_y, _z);
  const flat = max(0, 1 - max(0, heel.y - ice - 0.05) / 0.2); // (the bend at the heel gives by a few degrees)
  if (flat > 0) _x.lerp(_o.addScaledVector(_z, cos(lie)).divideScalar(sin(lie)), flat);
  return m.makeBasis(_x, _y, _z).setPosition(heel);
}
