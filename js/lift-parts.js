import { finishedPicture } from './gpu-memory.js';
import * as THREE from 'three/webgpu';
import { abs, attribute, float, fract, fwidth, mix, positionLocal, smoothstep, step, texture, uv, vec3, vec4 } from 'three/tsl';
import { nightGlow } from './building-kit.js';
import { winter } from './season.js';
import { QUALITY } from './quality.js';
import { mirrorsSurround, vehicleMaterial } from './surround-reflections.js';

// js/lift-parts.js
// What the mountain lifts are built of (js/lift-chairs.js, js/lift-cabins.js, js/lift-pylons.js, js/lift-stations.js): a
// kit that collects boxes, bars, tubes, wheels and lofted skins with a paint per vertex (colour, opacity, roughness,
// metalness and a KIND the shader draws: lamps, corrugated sheet, bands of panes, ground, lettering), the one material
// graph they share, and the canvas the stations' and cabins' names are lettered on. y up, metres.

export const DEG = Math.PI / 180;
export const KIND = { PLAIN: 0, NIGHT: 1, LAMP: 2, SHEET: 3, SIGN: 4, GROUND: 5, PANES: 6, SNOWED: 7, PLATE: 8, COUNT: 9, CLOTH: 10, STONE: 11, TILES: 12, LIT: 13, LITSHEET: 14 };
// (what turns on a chair: the bubble and the safety bar about HINGE, by the instance's `pose`)
// (GRIP: what runs on the rope, a cabin's carriage or a chair's clamp, about the rope itself: it lies along it, the rest hangs plumb)
export const PART = { BODY: 0, BUBBLE: 1, BAR: 2, GRIP: 3 };
/** `pose.w`: a vehicle's number and, in its fraction, the grip's tilt (rad, nose up) against the hanger */
export const numberAndTilt = (number, tilt) => number + 0.5 + Math.max(-1.4, Math.min(1.4, tilt)) / 4;

const _c = new THREE.Color();
/** A paint: hex colour, roughness, metalness, kind, opacity */
export const paint = (c, r = 0.5, m = 0.1, k = KIND.PLAIN, o = 1) => {
  _c.set(c);
  return { c, r, m, k, o, rgb: [_c.r, _c.g, _c.b] };
};
export const STEEL = {
  galv: paint(0xa9aeb2, 0.42, 0.55), // galvanised, a few winters old
  mast: paint(0x8d9498, 0.5, 0.45),
  dark: paint(0x3d4246, 0.55, 0.4),
  black: paint(0x17191b, 0.6, 0.15),
  rubber: paint(0x141516, 0.9, 0),
  rim: paint(0xc9cdd0, 0.35, 0.6),
  grate: paint(0x6d7377, 0.6, 0.45),
  white: paint(0xe6e8e9, 0.45, 0.05),
  concrete: paint(0x9b9892, 0.95, 0),
  orange: paint(0xe2561c, 0.65, 0),
  yellow: paint(0xf3b90f, 0.65, 0),
  red: paint(0xb3141f, 0.45, 0.1),
  green: paint(0x4d8b45, 0.5, 0.25),
  ground: paint(0x6f675c, 0.95, 0, KIND.GROUND)
};

const V = (p) => (p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2]));
const _t = new THREE.Vector3(), _s = new THREE.Vector3(), _u = new THREE.Vector3(), _n = new THREE.Vector3(), _e = new THREE.Vector3();

export class Kit {
  constructor() { this.pos = []; this.nor = []; this.tint = []; this.look = []; this.uv = []; this.index = []; this.part = PART.BODY; }

  get count() { return this.pos.length / 3; }
  get triangles() { return this.index.length / 3; }

  vertex(x, y, z, nx, ny, nz, m, u = 0, v = 0) {
    this.pos.push(x, y, z); this.nor.push(nx, ny, nz);
    this.tint.push(m.rgb[0], m.rgb[1], m.rgb[2], m.o);
    this.look.push(m.r, m.m, m.k, this.part);
    this.uv.push(u, v);
    return this.count - 1;
  }

  /** What `build` adds belongs to `part` (PART) */
  as(part, build) { const was = this.part; this.part = part; build(); this.part = was; return this; }

  /** A flat face through its corners, counter-clockwise from the outside; `at` the corners' [u, v] */
  face(points, m, at = null) {
    const P = points.map(V);
    _n.set(0, 0, 0);
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; _n.x += (a.y - b.y) * (a.z + b.z); _n.y += (a.z - b.z) * (a.x + b.x); _n.z += (a.x - b.x) * (a.y + b.y); }
    if (_n.lengthSq() < 1e-12) return this;
    _n.normalize();
    const b = this.count;
    P.forEach((p, i) => this.vertex(p.x, p.y, p.z, _n.x, _n.y, _n.z, m, at ? at[i][0] : 0, at ? at[i][1] : 0));
    for (let i = 1; i < P.length - 1; i++) this.index.push(b, b + i, b + i + 1);
    return this;
  }

  /** Lettering (`cell` of LETTERS) on the face with these four corners (from the lower left as one reads it) */
  sign(points, cell, m, { inset = 0, lift = 0.012, kind = KIND.SIGN } = {}) {
    const [a, b, c, d] = points.map(V), P = [a, b, c, d].map((p) => p.clone());
    _n.crossVectors(_t.subVectors(b, a), _s.subVectors(d, a)).normalize();
    const mid = new THREE.Vector3().add(a).add(b).add(c).add(d).multiplyScalar(0.25);
    for (const p of P) p.lerp(mid, inset).addScaledVector(_n, lift);
    const [u0, v0, u1, v1] = Array.isArray(cell) ? cell : cellRect(cell); // (or a rectangle of another canvas: js/funicular-cars.js)
    return this.face(P, { ...m, k: kind }, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
  }

  /** A box about its centre, turned by rx, then rz, then ry */
  box(w, h, d, x, y, z, m, { rx = 0, ry = 0, rz = 0, skip = '' } = {}) {
    const E = _e.set(0, 0, 0), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YZX'));
    for (const [id, n, u, v] of [['r', [1, 0, 0], [0, 0, -1], [0, 1, 0]], ['l', [-1, 0, 0], [0, 0, 1], [0, 1, 0]], ['t', [0, 1, 0], [1, 0, 0], [0, 0, -1]], ['b', [0, -1, 0], [1, 0, 0], [0, 0, 1]], ['f', [0, 0, 1], [1, 0, 0], [0, 1, 0]], ['k', [0, 0, -1], [-1, 0, 0], [0, 1, 0]]]) {
      if (skip.includes(id)) continue;
      const b = this.count, N = new THREE.Vector3(...n).applyQuaternion(q);
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        E.set((n[0] + u[0] * s + v[0] * t) * w / 2, (n[1] + u[1] * s + v[1] * t) * h / 2, (n[2] + u[2] * s + v[2] * t) * d / 2).applyQuaternion(q);
        this.vertex(x + E.x, y + E.y, z + E.z, N.x, N.y, N.z, m, ((s + 1) / 2) * (Math.abs(u[0]) * w + Math.abs(u[2]) * d), ((t + 1) / 2) * (Math.abs(v[1]) * h + Math.abs(v[2]) * d));
      }
      this.index.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    return this;
  }

  /** A bar of w x h between two points (w across, level; of a plumb bar w along x, h along z) */
  bar(a, b, w, h, m, { caps = false, up = null } = {}) {
    const A = V(a), B = V(b), t = new THREE.Vector3().subVectors(B, A).normalize();
    const ref = up ? V(up) : Math.abs(t.y) > 0.98 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
    const s = new THREE.Vector3().crossVectors(t, ref).normalize(), u = new THREE.Vector3().crossVectors(s, t);
    const at = (p, i, j) => new THREE.Vector3().copy(p).addScaledVector(s, i * w / 2).addScaledVector(u, j * h / 2);
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let k = 0; k < 4; k++) { const [p, q] = [C[k], C[(k + 1) % 4]]; this.face([at(A, ...q), at(A, ...p), at(B, ...p), at(B, ...q)], m); }
    if (caps) { this.face(C.map((c) => at(A, ...c)), m); this.face([...C].reverse().map((c) => at(B, ...c)), m); }
    return this;
  }

  /** A round tube through `points`; `smooth`: points between each two along a curve; `r` one radius or one at each end */
  tube(points, r, m, { sides = 6, smooth = 0, caps = false } = {}) {
    let P = points.map(V);
    if (smooth) P = new THREE.CatmullRomCurve3(P, false, 'centripetal').getPoints((P.length - 1) * (smooth + 1));
    const n = P.length, [r0, r1] = Array.isArray(r) ? r : [r, r], base = this.count;
    _t.subVectors(P[1], P[0]).normalize();
    _s.set(0, 0, 1);
    if (Math.abs(_t.z) > 0.9) _s.set(1, 0, 0);
    const side = _s.clone(), rings = [];
    for (let i = 0; i < n; i++) {
      _t.subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize();
      side.addScaledVector(_t, -side.dot(_t)).normalize();
      _u.crossVectors(_t, side);
      const R = r0 + (r1 - r0) * (i / (n - 1)), ring = [];
      for (let k = 0; k < sides; k++) {
        const q = (k / sides) * Math.PI * 2, c = Math.cos(q), s = Math.sin(q), nx = side.x * c + _u.x * s, ny = side.y * c + _u.y * s, nz = side.z * c + _u.z * s;
        ring.push([P[i].x + nx * R, P[i].y + ny * R, P[i].z + nz * R]);
        this.vertex(...ring[k], nx, ny, nz, m);
      }
      rings.push(ring);
      if (i) for (let k = 0; k < sides; k++) { const p = base + (i - 1) * sides, q = p + sides, j = (k + 1) % sides; this.index.push(p + k, p + j, q + j, p + k, q + j, q + k); }
    }
    if (caps) { this.face([...rings[0]].reverse(), m); this.face(rings[n - 1], m); }
    return this;
  }

  /** A wheel or drum: axle direction 'x' or 'y', `profile` [[along the axle, radius], …] with a face a segment */
  drum([x, y, z], profile, m, { axis = 'x', seg = 12, from = 0, to = 1 } = {}) {
    const whole = to - from >= 1;
    const at = (a, r, q) => (axis === 'x' ? [x + a, y + Math.sin(q) * r, z + Math.cos(q) * r] : [x + Math.sin(q) * r, y + a, z + Math.cos(q) * r]);
    for (let i = 0; i < profile.length - 1; i++) {
      const [a0, r0] = profile[i], [a1, r1] = profile[i + 1], M = profile[i][2] || m, l = Math.hypot(a1 - a0, r1 - r0) || 1, na = -(r1 - r0) / l, nr = (a1 - a0) / l, base = this.count, cols = whole ? seg : seg + 1;
      for (let k = 0; k < cols; k++) {
        const q = (from + (k / seg) * (to - from)) * Math.PI * 2, N = axis === 'x' ? [na, Math.sin(q) * nr, Math.cos(q) * nr] : [Math.sin(q) * nr, na, Math.cos(q) * nr];
        for (const [a, r] of [[a0, r0], [a1, r1]]) this.vertex(...at(a, r, q), ...N, M, (k / seg) * 6.28 * r, a - a0);
      }
      for (let k = 0; k < seg; k++) {
        const p = base + k * 2, q = base + ((k + 1) % cols) * 2;
        if (axis === 'x') this.index.push(p, p + 1, q + 1, p, q + 1, q); else this.index.push(p, q, q + 1, p, q + 1, p + 1);
      }
    }
    return this;
  }

  /** A solid wheel on a level axle (along x, or z: `along`): the tread and its two faces */
  wheel([x, y, z], half, r, m, { seg = 10, side = m, along = 'x' } = {}) {
    const at = (a, q) => { const u = Math.cos(q) * r, v = Math.sin(q) * r; return along === 'x' ? [x + a, y + v, z + u] : [x - u, y + v, z + a]; }, b = this.count;
    for (let k = 0; k < seg; k++) { const q = (k / seg) * Math.PI * 2, p = at(0, q), n = [(p[0] - x) / r, (p[1] - y) / r, (p[2] - z) / r]; this.vertex(...at(-half, q), ...n, m); this.vertex(...at(half, q), ...n, m); }
    for (let k = 0; k < seg; k++) { const p = b + k * 2, q = b + ((k + 1) % seg) * 2; this.index.push(p, p + 1, q + 1, p, q + 1, q); }
    const rim = (a) => Array.from({ length: seg }, (_, k) => at(a, (k / seg) * Math.PI * 2));
    this.face(rim(half).reverse(), side); this.face(rim(-half), side);
    return this;
  }

  /** Another kit's content, turned (rx, then rz, then ry), moved to x, y, z */
  add(kit, { x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0 } = {}) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), b = this.count;
    for (let i = 0; i < kit.count; i++) {
      _s.fromArray(kit.pos, i * 3).applyQuaternion(q); _n.fromArray(kit.nor, i * 3).applyQuaternion(q);
      this.pos.push(_s.x + x, _s.y + y, _s.z + z); this.nor.push(_n.x, _n.y, _n.z);
    }
    for (const k of ['tint', 'look', 'uv']) for (const v of kit[k]) this[k].push(v);
    for (const i of kit.index) this.index.push(i + b);
    return this;
  }

  /** The geometry for liftMaterial(): bytes for the paints and normals, 28 bytes a vertex */
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.count, nor = new Int8Array(n * 4), tint = new Uint8Array(n * 4), look = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 3; c++) { nor[i * 4 + c] = Math.round(this.nor[i * 3 + c] * 127); tint[i * 4 + c] = Math.round(Math.sqrt(this.tint[i * 4 + c]) * 255); }
      tint[i * 4 + 3] = Math.round(this.tint[i * 4 + 3] * 255);
      look[i * 4] = Math.round(this.look[i * 4] * 255); look[i * 4 + 1] = Math.round(this.look[i * 4 + 1] * 255); look[i * 4 + 2] = this.look[i * 4 + 2]; look[i * 4 + 3] = this.look[i * 4 + 3];
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute('tint', new THREE.BufferAttribute(tint, 4, true));
    g.setAttribute('look', new THREE.BufferAttribute(look, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.index), 1) : new THREE.BufferAttribute(new Uint16Array(this.index), 1));
    return g;
  }

  /** The plain geometry of a far shape: position, normal and `color`, not indexed (js/bergbahnen.js vehicleMaterial) */
  plain() {
    const g = new THREE.BufferGeometry(), out = { position: [], normal: [], color: [] };
    for (const i of this.index) {
      out.position.push(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]);
      out.normal.push(this.nor[i * 3], this.nor[i * 3 + 1], this.nor[i * 3 + 2]);
      out.color.push(this.tint[i * 4], this.tint[i * 4 + 1], this.tint[i * 4 + 2]);
    }
    for (const [k, v] of Object.entries(out)) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3));
    return g;
  }
}

// --- The lettering ------------------------------------------------------------------------------------------------------------
// One canvas for all the lifts: a row each, [x, y, w, h] of 1024 x 1024 px. The hand-lettered names of the Jakobshorn's
// stations, the boards of the Parsenn's, the cabins' names, the notices at the entrances, the pylons' numbers.
const SIZE = 1024;
const HAND = '"Marker Felt", "Segoe Print", "Chalkboard SE", "Comic Sans MS", cursive', SANS = '"Helvetica Neue", Arial, sans-serif';
const row = (text, x, y, w, h, o) => ({ text, at: [x, y, w, h], ...o });
export const LETTERS = {
  clavadeler: row('CLAVADELER BUBBLE', 0, 0, 640, 64, { font: `300 54px ${HAND}`, ink: '#2a3f6e', slant: -0.18 }),
  jatz: row('JATZ QUATTRO', 0, 64, 480, 64, { font: `300 54px ${HAND}`, ink: '#2a3f6e', slant: -0.18 }),
  usser: row('USSER ISCH EXPRESS', 0, 128, 640, 64, { font: `300 54px ${HAND}`, ink: '#22262c', slant: -0.18 }),
  braema: row('BRÄMA JET', 640, 0, 384, 72, { font: `400 60px ${HAND}`, ink: '#ffffff', slant: -0.1 }),
  carjoel: row('Davos - Carjöl - Fuxägufer', 0, 192, 640, 56, { font: `700 44px ${SANS}`, ink: '#a3262c' }),
  parsennRapid: row('PARSENN RAPID', 0, 248, 512, 84, { font: `800 62px ${SANS}`, ink: '#3b4a5e', board: '#a9b7c4' }),
  meierhof: row('MEIERHOFTÄLI', 0, 332, 512, 72, { font: `italic 800 54px ${SANS}`, ink: '#ffffff', board: '#1d4f9c' }),
  totalp: row('TOTALP', 512, 248, 384, 84, { font: `800 74px ${SANS}`, ink: '#eef3fb', edge: '#2d5fb4' }),
  rinerhorn: row('rinerhorn', 512, 332, 320, 88, { font: `700 66px ${SANS}`, ink: '#23272e', under: 'DAVOS KLOSTERS' }),
  parsenn: row('parsenn', 640, 72, 320, 88, { font: `700 66px ${SANS}`, ink: '#23272e', under: 'DAVOS KLOSTERS' }),
  rinerhornHouse: row('Rinerhorn', 0, 404, 420, 100, { font: `italic 700 84px ${HAND}`, ink: '#f2a33a', edge: '#b3261c' }),
  pischa: row('Pischa', 420, 420, 300, 100, { font: `italic 900 92px ${SANS}`, ink: '#ffffff' }),
  pischaHouse: row('Pischa', 720, 420, 304, 100, { font: `800 88px ${SANS}`, ink: '#e2562b' }),
  gipfel: row('WEISSFLUHGIPFEL', 0, 520, 512, 60, { font: `800 50px ${SANS}`, ink: '#ffffff' }),
  gipfelEnd: row('GIPFEL', 512, 520, 256, 60, { font: `900 54px ${SANS}`, ink: '#22336f' }),
  huette: row('PARSENNHÜTTE', 0, 580, 512, 60, { font: `800 50px ${SANS}`, ink: '#ffffff' }),
  strelaberg: row('STRELAPASS', 512, 584, 256, 48, { font: `800 38px ${SANS}`, ink: '#23272e' }),
  sprayed: { at: [776, 524, 240, 108], draw: sprayed },
  jakobshorn: { at: [408, 900, 616, 124], draw: outline },
  count1: { at: [408, 836, 48, 56], draw: counts('1') }, count2: { at: [456, 836, 48, 56], draw: counts('2') }, count3: { at: [504, 836, 48, 56], draw: counts('3') }, count4: { at: [552, 836, 48, 56], draw: counts('4') }, // (1 to 4 side by side: the Jakobshornbahn's cabins, by the instance's `pose`)
  schifer: row('Obersäss', 0, 640, 420, 64, { font: `700 54px Optima, Georgia, serif`, ink: '#f4f2ec' }),
  timetable: { at: [420, 640, 384, 192], draw: timetable },
  notice: { at: [804, 640, 110, 160], draw: notice },
  rules: { at: [914, 640, 110, 160], draw: rules },
  slow: { at: [804, 800, 160, 100], draw: slowDown },
  jakobshornSolid: row('JAKOBSHORN', 600, 836, 200, 60, { font: `800 40px ${SANS}`, ink: '#ffffff' }),
  jakobshornFront: row('Jakobshorn', 640, 164, 384, 72, { font: `italic 900 62px ${SANS}`, ink: '#d5202a' }),
  skiRent: row('SKI & SNOWBOARD', 836, 340, 184, 40, { font: `700 30px ${SANS}`, ink: '#ffffff' }),
  swoosh: { at: [0, 704, 420, 110], draw: swoosh },
  // (0 to 31, eight a row, 51 x 48 px each: the pylons' number plates)
  numbers: { at: [0, 832, 408, 192], draw: numbers }
};
const cellRect = (id) => { const [x, y, w, h] = LETTERS[id].at, p = 1.5; return [(x + p) / SIZE, 1 - (y + h - p) / SIZE, (x + w - p) / SIZE, 1 - (y + p) / SIZE]; };
export { cellRect };

function timetable(g, x, y, w, h) {
  g.fillStyle = '#26365c'; g.fillRect(x, y, w, h);
  g.fillStyle = '#fff'; g.textAlign = 'left';
  g.font = `700 40px ${SANS}`; g.fillText('Betriebszeiten', x + 16, y + 42);
  g.font = `400 21px ${SANS}`;
  ['Timetable', 'Erste Fahrt / First run', 'Letzte Fahrt / Last run', 'Letzte Pistenkontrolle'].forEach((t, i) => g.fillText(t, x + 16, y + 74 + i * 32));
  ['09.00', '16.00', '16.15'].forEach((t, i) => { g.fillStyle = '#1d5b37'; g.fillRect(x + 288, y + 84 + i * 32, 84, 28); g.fillStyle = '#fff'; g.font = `600 22px ${SANS}`; g.fillText(t, x + 300, y + 106 + i * 32); });
}
// Sprayed on the ticket house below the Strelaberg (the photograph's is pink too; the word is the game's own)
function sprayed(g, x, y, w, h) {
  g.save(); g.lineJoin = 'round'; g.textAlign = 'left';
  g.fillStyle = 'rgba(232,170,60,0.75)'; for (const [a, b, r] of [[0.12, 0.25, 9], [0.5, 0.86, 7], [0.93, 0.3, 10], [0.7, 0.12, 6]]) { g.beginPath(); g.arc(x + a * w, y + b * h, r, 0, 7); g.fill(); }
  let at = x + 10;
  [...'STRELA'].forEach((c, i) => {
    g.save(); g.translate(at, y + h * (0.8 + 0.05 * Math.sin(i * 2.1))); g.rotate(-0.09 + 0.07 * Math.cos(i * 1.7)); g.font = `900 ${i % 2 ? 70 : 78}px ${SANS}`;
    g.strokeStyle = '#2a1c22'; g.lineWidth = 13; g.strokeText(c, 4, 5); g.strokeStyle = '#f7dfe6'; g.lineWidth = 6; g.strokeText(c, 0, 0); g.fillStyle = '#cf4569'; g.fillText(c, 0, 0);
    at += g.measureText(c).width * 0.78; g.restore();
  });
  g.restore();
}
function notice(g, x, y, w, h) {
  g.fillStyle = '#f2f2ee'; g.fillRect(x, y, w, h);
  g.fillStyle = '#c33026'; g.fillRect(x + 8, y + 8, w - 16, 26);
  g.fillStyle = '#4a4e54';
  for (let i = 0; i < 11; i++) g.fillRect(x + 10, y + 46 + i * 10, (w - 20) * (0.55 + 0.45 * Math.abs(Math.sin(i * 2.3))), 3);
}
function rules(g, x, y, w, h) {
  g.fillStyle = '#f5b417'; g.fillRect(x, y, w, h);
  g.strokeStyle = '#1b1b1b'; g.lineWidth = 6; g.lineCap = 'round';
  for (const k of [0, 1]) {
    const ox = x + 34, oy = y + 26 + k * 74;
    g.beginPath(); g.arc(ox + 14, oy, 5, 0, 7); g.moveTo(ox + 14, oy + 8); g.lineTo(ox + 12, oy + 26); g.lineTo(ox + 28, oy + 28); g.lineTo(ox + (k ? 32 : 40), oy + 44); g.moveTo(ox + 2, oy + 34); g.lineTo(ox + 44, oy + (k ? 34 : 20)); g.stroke();
  }
}
function slowDown(g, x, y, w, h) {
  g.fillStyle = '#f5b417'; g.fillRect(x, y, w, h);
  g.fillStyle = '#1b1b1b'; g.textAlign = 'center'; g.font = `800 30px ${SANS}`;
  g.fillText('LANGSAM', x + w / 2, y + 44); g.fillText('SLOW', x + w / 2, y + 82);
}
// (behind it on the cabins' sides: the red rising towards the front, a black arc through it)
function swoosh(g, x, y, w, h) {
  const arc = (y0, y1, bend) => { g.moveTo(x, y + h * y0); g.quadraticCurveTo(x + w * 0.45, y + h * bend, x + w, y + h * y1); };
  g.fillStyle = '#c3121d'; g.beginPath(); arc(0.9, 0.3, 0.42); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill();
  g.fillStyle = '#101214'; g.beginPath(); arc(1.0, 0.62, 0.55); g.lineTo(x + w, y + h * 0.7); g.quadraticCurveTo(x + w * 0.5, y + h * 0.66, x + w * 0.12, y + h); g.fill();
  g.beginPath(); g.moveTo(x + w * 0.3, y + h); g.quadraticCurveTo(x + w * 0.55, y + h * 0.72, x + w, y + h * 0.84); g.lineTo(x + w, y + h); g.fill();
}
// The Jakobshornbahn's lettering: hollow capitals, only their outlines white on the dark panes
function outline(g, x, y, w, h) {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.font = `900 118px ${SANS}`;
  const k = (w - 16) / g.measureText('JAKOBSHORN').width;
  g.translate(x + w / 2, y + h / 2 + 5); g.scale(k, 1);
  g.strokeStyle = '#ffffff'; g.lineWidth = 13; g.strokeText('JAKOBSHORN', 0, 0);
  g.globalCompositeOperation = 'destination-out'; g.fillText('JAKOBSHORN', 0, 0);
  g.lineWidth = 2; g.strokeText('JAKOBSHORN', 0, 0);
}
function counts(n) { return (g, x, y, w, h) => { g.textAlign = 'center'; g.font = `800 50px ${SANS}`; g.fillStyle = '#ffffff'; g.fillText(n, x + w / 2, y + h - 9); }; }
function numbers(g, x, y) {
  g.textAlign = 'center'; g.font = `800 34px ${SANS}`;
  for (let i = 0; i < 32; i++) {
    const cx = x + (i % 8) * 51, cy = y + Math.floor(i / 8) * 48;
    g.fillStyle = '#ffffff'; g.fillRect(cx, cy, 51, 48);
    g.fillStyle = '#1b2f63'; g.fillText(String(i), cx + 25.5, cy + 36);
  }
}
function drawLetters(g) {
  g.clearRect(0, 0, SIZE, SIZE);
  for (const l of Object.values(LETTERS)) {
    const [x, y, w, h] = l.at;
    g.save();
    g.beginPath(); g.rect(x, y, w, h); g.clip();
    if (l.draw) { l.draw(g, x, y, w, h); g.restore(); continue; }
    if (l.board) { g.fillStyle = l.board; g.fillRect(x, y, w, h); }
    g.font = l.font; g.textAlign = 'center'; g.textBaseline = 'middle';
    const cy = y + h * (l.under ? 0.4 : 0.53), width = Math.min(1, (w - 24) / g.measureText(l.text).width);
    g.translate(x + w / 2, cy); g.transform(width, 0, l.slant || 0, 1, 0, 0);
    if (l.edge) { g.strokeStyle = l.edge; g.lineWidth = 7; g.lineJoin = 'round'; g.strokeText(l.text, 0, 0); }
    g.fillStyle = l.ink; g.fillText(l.text, 0, 0);
    if (l.under) { g.font = `600 20px ${SANS}`; g.fillText(l.under, 40, h * 0.4); }
    g.restore();
  }
}
let letters = null;
function lettering() {
  if (letters) return letters;
  const c = document.createElement('canvas'), s = QUALITY.mobile ? 0.5 : 1;
  c.width = c.height = SIZE * s;
  const g = c.getContext('2d', QUALITY.softCanvases ? { willReadFrequently: true } : undefined);
  g.scale(s, s);
  drawLetters(g);
  letters = finishedPicture(new THREE.CanvasTexture(c));
  letters.colorSpace = THREE.SRGBColorSpace;
  letters.anisotropy = QUALITY.mobile ? 1 : 8;
  return letters;
}

// --- The material -------------------------------------------------------------------------------------------------------------
export const HINGE = { y: -2.02, z: -0.08, open: 1.45, bar: 1.5 }; // the bubble's and the safety bar's axle on a chair, and how far they swing up
const SNOW = vec3(0.78, 0.81, 0.87);
const materials = new Map();
/**
 * The near shapes' material. `glass`: see-through panes (blended, one skin over the other in the order of the index:
 * the panes come last); `poses`: a chair's or cabin's instance with `pose` (cos and sin of its yaw, how far its bubble is
 * up, numberAndTilt()): js/lift-lines.js; `plates`: the pylons, `pose.w` the number on the plate; `stone`: the masonry and the
 * big sheets too (the buildings); `sheet` { key, map() }: another canvas for the lettering
 */
export function liftMaterial({ glass = false, poses = false, plates = false, stone = false, sheet = null } = {}) {
  const key = `${glass}${poses}${plates}${stone}${sheet?.key || ''}`;
  if (materials.has(key)) return materials.get(key);
  const m = glass ? vehicleMaterial({ transparent: true, side: THREE.DoubleSide }) : new THREE.MeshStandardNodeMaterial(); // (with panes: the cabins, the funiculars' cars and the chairs near by)
  m.name = `Lifts${glass ? ' glass' : ''}${plates ? ' pylons' : ''}`;
  const t = attribute('tint', 'vec4'), look = attribute('look', 'vec4'), kind = look.z.mul(255), at = uv();
  const is = (k) => float(1).sub(smoothstep(0.3, 0.6, abs(kind.sub(k))));
  let base = t.xyz.mul(t.xyz);
  // corrugated sheet and upright boards: a rib every 0.28 m along u, gone before it is finer than a pixel
  const rib = smoothstep(0.12, 0.3, abs(fract(at.x.div(0.28)).sub(0.5)));
  base = base.mul(mix(1, mix(0.62, 1.08, rib), is(KIND.SHEET).max(is(KIND.LITSHEET)).mul(float(1).sub(smoothstep(0.04, 0.12, fwidth(at.x))))));
  // a band of panes: a pane a unit of u, slim bars between them
  const pane = is(KIND.PANES), barAt = abs(fract(at.x).sub(0.5)), bar = smoothstep(0.455, 0.475, barAt).max(smoothstep(0.44, 0.47, abs(at.y.sub(0.5))));
  base = mix(base, vec3(0.3, 0.32, 0.34), pane.mul(bar).mul(0.8));
  // rough masonry: stones of a course's height, each its own grey, the joints between; and a shell of big sheets
  const detail = float(1).sub(smoothstep(0.08, 0.3, fwidth(at.x)));
  if (stone) {
    const sx = at.x.add(at.y.mul(6.1).add(at.x.mul(2.3)).sin().mul(0.035)), sy = at.y.add(at.x.mul(4.7).add(1.3).sin().mul(0.028)); // (no two stones alike)
    const course = sy.div(0.42).floor(), slide = course.mul(0.37).sin().mul(4.7), cell = sx.add(slide).div(course.mul(1.7).sin().mul(0.16).add(0.6)), id = cell.floor();
    const edge = smoothstep(0.008, 0.04, fract(cell).min(fract(cell).oneMinus()).mul(0.62)).mul(smoothstep(0.008, 0.04, fract(sy.div(0.42)).min(fract(sy.div(0.42)).oneMinus()).mul(0.42)));
    const tone = fract(id.mul(12.9898).add(course.mul(78.233)).sin().mul(43758.5));
    base = mix(base, mix(base.mul(0.62), base.mul(tone.mul(0.42).add(0.66)).mul(vec3(1).add(vec3(0.05, 0, -0.07).mul(fract(tone.mul(17.3)).sub(0.4)))), edge), is(KIND.STONE).mul(detail));
    const row = at.y.div(1.15), sheetId = at.x.div(2.4).add(row.floor().mul(0.5)), seam = smoothstep(0.0, 0.05, fract(row).min(fract(row).oneMinus()).mul(1.15)).mul(smoothstep(0.0, 0.05, fract(sheetId).min(fract(sheetId).oneMinus()).mul(2.4)));
    base = base.mul(mix(1, seam.mul(0.35).add(0.65).mul(fract(sheetId.floor().mul(7.13).add(row.floor().mul(3.7)).sin().mul(911.3)).mul(0.1).add(0.95)), is(KIND.TILES).mul(detail)));
  }
  // the trodden ground of a station: gravel, snow in winter
  base = mix(base, SNOW, is(KIND.GROUND).mul(winter));
  base = mix(base, SNOW, is(KIND.SNOWED).mul(winter).mul(0.92));
  // lettering over the face's own colour
  const number = poses ? attribute('pose', 'vec4').w.add(0.01).floor() : null;
  const plateUv = plates ? at.add(vec4(attribute('pose', 'vec4').w.mod(8).mul(51 / SIZE), attribute('pose', 'vec4').w.div(8).floor().mul(-48 / SIZE), 0, 0).xy) : at;
  const countUv = poses ? at.add(vec4(number.sub(1).mul(48 / SIZE), 0, 0, 0).xy) : at;
  const ink = texture(sheet ? sheet.map() : lettering(), plates ? mix(at, plateUv, is(KIND.PLATE)) : poses ? mix(at, countUv, is(KIND.COUNT)) : at), sign = is(KIND.SIGN).max(plates ? is(KIND.PLATE) : 0).max(poses ? is(KIND.COUNT) : 0);
  base = mix(base, ink.rgb.div(ink.a.max(0.02)), sign.mul(ink.a));
  // the riders' jackets, trousers and helmets, by their number (the paint's red: which of the three)
  if (poses) {
    const n = number, h = fract(n.mul(0.618).add(t.x.mul(t.x).mul(2.7))), v = fract(n.mul(0.377).add(t.x.mul(3.1)));
    const hue = h.add(vec3(0, 0.33, 0.67)).mul(6.283).cos().mul(0.5).add(0.5).pow(1.6);
    base = mix(base, mix(vec3(0.03, 0.034, 0.042), mix(hue, vec3(hue.dot(vec3(0.33))), 0.38).mul(0.42).add(0.02), step(0.45, v)), is(KIND.CLOTH));
  }
  m.colorNode = base;
  m.roughnessNode = mix(look.x, 0.95, is(KIND.SNOWED).mul(winter));
  m.metalnessNode = look.y;
  const glow = nightGlow();
  // (inside a lit hall or car: what the lamps under its ceiling would show, without a light of their own)
  const inside = is(KIND.LIT).max(is(KIND.LITSHEET)).mul(glow.mul(0.42));
  m.emissiveNode = base.mul(vec3(1, 0.84, 0.62)).mul(inside).add(base.mul(is(KIND.NIGHT)).mul(glow.mul(5))).add(base.mul(is(KIND.LAMP)).mul(glow.mul(1.5).add(1.8)))
    .add(vec3(1, 0.72, 0.42).mul(pane).mul(bar.oneMinus()).mul(glow.mul(0.32)));
  if (glass) { m.opacityNode = t.w.max(sign.mul(ink.a)); m.alphaTest = 0.02; } // (lettering on a pane: its paint's own opacity 0)
  if (poses) {
    // (the group stands at the origin, so the instances' yaw is all it takes to turn the parts' own shift into the world)
    const pose = attribute('pose', 'vec4'), part = look.w.mul(255), p = attribute('position', 'vec3');
    const grip = step(2.5, part), swings = pose.z.mul(mix(HINGE.open, HINGE.bar, step(1.5, part))), tilt = fract(pose.w).sub(0.5).mul(4);
    const a = mix(swings, tilt, grip).mul(smoothstep(0.5, 0.6, part));
    const c = a.cos(), s = a.sin(), y = p.y.sub(mix(HINGE.y, 0, grip)), z = p.z.sub(mix(HINGE.z, 0, grip));
    const dy = y.mul(c).add(z.mul(s)).sub(y), dz = z.mul(c).sub(y.mul(s)).sub(z);
    m.positionNode = positionLocal.add(vec3(pose.y.mul(dz), dy, pose.x.mul(dz)));
  }
  if (glass) mirrorsSurround(m, { outside: true, gloss: 2.2 });
  materials.set(key, m);
  return m;
}
