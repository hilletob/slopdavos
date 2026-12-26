import * as THREE from 'three/webgpu';
import { normalViewGeometry, normalize } from 'three/tsl';
import { painted } from './missions-props.js';
import { QUALITY } from './quality.js';
import { isWinter } from './season.js';
import { ball, joint, kit, loft, toward } from './wild-animals.js';

// js/squirrel.js
// The animals of the Eichhörnliplatz (js/missions-squirrel.js), built in code, life size, +z ahead, the origin on the ground:
//   createSquirrel(coat)     the European red squirrel (Sciurus vulgaris) in one of the coats of these woods: bounding in arcs,
//                            hunched over a nut in both paws, head first down a trunk
//   createNutcracker()       the nutcracker: brown with white drops, the white under its tail
// Each is { group, pose(dt, state) }.
//
// What makes the species: 21 cm and a tail of 18, a slight body with big haunches and long hind feet, high ears with a brush
// (as long as the ear again in winter, next to nothing in summer), a white belly with a sharp edge under every coat, the tail
// all of one colour. In the mountains most are dark brown to black, often russet on the legs; in winter the flanks go grey.

/** The coats: fur, back (darker), flank in winter, edge above the white, legs, tail, ears */
export const COATS = {
  red: { fur: 0x99633f, back: 0x7e4e33, winter: 0x8f7a69, edge: 0xb27a52, legs: 0xa66842, tail: 0x74472f, ears: 0x6f4230 }, // (fox red)
  carrot: { fur: 0xb27a4e, back: 0x9c6640, winter: 0xa5907b, edge: 0xc69766, legs: 0xb87c4d, tail: 0xa86f47, ears: 0x9c6742 }, // (the light one, orange to the tip of its tail)
  brown: { fur: 0x76503a, back: 0x5f3f2e, winter: 0x7a685a, edge: 0x976547, legs: 0x8b593e, tail: 0x4c3428, ears: 0x54382a }, // (chestnut, the tail darker)
  dark: { fur: 0x534139, back: 0x43342d, winter: 0x62564f, edge: 0x875a41, legs: 0x76503e, tail: 0x3a2d27, ears: 0x40312a }, // (the Davos one: dark brown, russet on the legs)
  umber: { fur: 0x47403c, back: 0x39332f, winter: 0x5b5755, edge: 0x594a41, legs: 0x4a3f39, tail: 0x332e2b, ears: 0x38322e }, // (black-brown, slate grey in winter)
  black: { fur: 0x34302e, back: 0x292624, winter: 0x413e3d, edge: 0x3c3633, legs: 0x312c2a, tail: 0x282423, ears: 0x292624 }
};

// --- The squirrel: one skin over a small skeleton -------------------------------------------------------------------------
// The body is one surface: tapered limbs blended into each other (a distance field, meshed once). The fur are small cards with
// a tuft of hairs each (hairSheet), lying back over the skin, long ones on the tail and at the ears. pose() works out the joints
// (legs and arms reach for a spot, see bend()) and the skin follows them.
const rnd = (n) => { const v = Math.sin(n * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
const mix = (a, b, k) => a + (b - a) * k, sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), step = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const TAILS = 8, TAIL_L = 0.0215;
// the joints at rest [x, y, z] (each side: left, then right)
const HIP = 0, WAIST = 1, CHEST = 2, HEAD = 3, THIGH = 4, SHIN = 6, FOOT = 8, ARM = 10, FORE = 12, PAW = 14, TAIL = 16;
const LEG = { hip: [0.0165, 0.056, -0.058], knee: [0.026, 0.037, -0.024], ankle: [0.0245, 0.0135, -0.063] }, FRONT = { shoulder: [0.0135, 0.055, 0.041], elbow: [0.0185, 0.031, 0.018], wrist: [0.0145, 0.0095, 0.038] };
const pair = ([x, y, z]) => [[x, y, z], [-x, y, z]];
const JOINTS = [[0, 0.06, -0.06], [0, 0.071, -0.018], [0, 0.066, 0.03], [0, 0.083, 0.07], ...pair(LEG.hip), ...pair(LEG.knee), ...pair(LEG.ankle), ...pair(FRONT.shoulder), ...pair(FRONT.elbow), ...pair(FRONT.wrist), ...Array.from({ length: TAILS }, (_, i) => [0, 0.064, -0.083 - i * TAIL_L])];
// the blended limbs: [from, radius, to, radius, joint, zone]
const side = (s, o) => { const at = ([x, y, z], dx = 0, dy = 0, dz = 0) => [s * (x + dx), y + dy, z + dz], { hip, knee, ankle } = LEG, { shoulder, elbow, wrist } = FRONT; return [
  [at(hip, 0.0015, 0, 0.003), 0.0275, at(knee, -0.002, 0.003, -0.005), 0.0162, THIGH + o, 'haunch'], [at(knee, 0, 0, -0.004), 0.0112, at(ankle, 0, 0.001), 0.0056, SHIN + o, 'leg'],
  [at(ankle, 0, -0.0055, -0.001), 0.0052, at(ankle, 0.002, -0.0085, 0.036), 0.0054, FOOT + o, 'foot'],
  [at(shoulder), 0.0125, at(elbow, 0, 0.001, 0.002), 0.0072, ARM + o, 'arm'], [at(elbow, 0, 0, 0.001), 0.0066, at(wrist, 0, 0.001), 0.0043, FORE + o, 'leg'], [at(wrist), 0.0044, at(wrist, 0, -0.0045, 0.009), 0.0042, PAW + o, 'foot'],
  [[s * 0.0092, 0.086, 0.088], 0.0128, [s * 0.0045, 0.0825, 0.107], 0.0078, HEAD, 'head'] // (the cheek)
]; };
const LIMBS = [
  [[0, 0.056, -0.076], 0.0215, [0, 0.063, -0.046], 0.0305, HIP, 'trunk'], [[0, 0.063, -0.046], 0.0305, [0, 0.066, -0.008], 0.0285, WAIST, 'trunk'], [[0, 0.066, -0.008], 0.0285, [0, 0.0655, 0.034], 0.0238, CHEST, 'trunk'], [[0, 0.067, 0.036], 0.0222, [0, 0.083, 0.072], 0.0172, CHEST, 'neck'],
  [[0, 0.0915, 0.081], 0.0202, [0, 0.0905, 0.0925], 0.0178, HEAD, 'head'], [[0, 0.0885, 0.095], 0.0162, [0, 0.0845, 0.1125], 0.0078, HEAD, 'head'], [[0, 0.0845, 0.1115], 0.0076, [0, 0.0832, 0.1165], 0.006, HEAD, 'head'], // (skull, brow, snout)
  [[0, 0.064, -0.09], 0.0095, [0, 0.059, -0.068], 0.018, HIP, 'trunk'], ...side(1, 0), ...side(-1, 1)
];

/** The distance to a tapered limb */
function limbAt(l, x, y, z) {
  const [a, ra, b, rb] = l, dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], k = sat(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz));
  return Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k, z - a[2] - dz * k) - ra - (rb - ra) * k;
}
const BLEND = 0.0075;
function field(x, y, z) {
  let d = 1;
  for (const l of LIMBS) { const e = limbAt(l, x, y, z), h = sat(0.5 + (0.5 * (d - e)) / BLEND); d = d + (e - d) * h - BLEND * h * (1 - h); }
  return d;
}
const slope = (x, y, z) => { const e = 0.0012, g = [field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)], l = Math.hypot(...g) || 1; return g.map((v) => v / l); };
const wob = (x, y, z) => Math.sin(x * 310 + y * 170) * Math.sin(z * 260 - y * 210 + 1) * 0.5 + Math.sin(x * 730 - z * 610) * Math.sin(y * 690 + z * 340) * 0.3;

// The sheet of hairs, drawn once: on the left the coat's lie (opaque), on the right four tufts from the roots (v 0) to the tips
let _sheet = null;
const SKIN_U = (x, y) => 0.03 + 0.42 * sat((Math.abs(x) - y + 0.125) / 0.18), PLAIN = [0.4925, 0.5];
function hairSheet() {
  if (_sheet) return _sheet;
  const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }), grey = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
  g.fillStyle = grey(222); g.fillRect(0, 0, W / 2, H);
  for (let i = 0; i < 1900; i++) { const x = 4 + rnd(i) * 236, y = rnd(i + 0.37) * H, L = 18 + 30 * rnd(i + 0.71); g.strokeStyle = grey(rnd(i + 0.13) < 0.5 ? 165 : 250, 0.3); g.lineWidth = 0.7 + 0.7 * rnd(i + 0.55); for (const o of [-H, 0, H]) { g.beginPath(); g.moveTo(x, y + o); g.lineTo(x + 6 * (rnd(i + 0.9) - 0.5), y + o + L); g.stroke(); } }
  g.fillStyle = grey(255); g.fillRect(244, 0, 16, H);
  for (let k = 0; k < 4; k++) for (let i = 0; i < 30; i++) { // (each hair a slim spike)
    const n = k * 40 + i, mid = 262 + k * 62 + 31, off = 34 * (rnd(n + 0.2) - 0.5), L = H * (0.68 + 0.3 * rnd(n + 0.6)) * (1 - 0.3 * Math.abs(off / 17)), x0 = mid + off, x1 = mid + off * 1.4 + 9 * (rnd(n + 0.8) - 0.5), w = 1.9 + 1.3 * rnd(n + 0.4);
    g.fillStyle = grey(Math.round(170 + 85 * rnd(n + 0.1))); g.beginPath(); g.moveTo(x0 - w, 0); g.quadraticCurveTo((x0 + x1) / 2 - w, L * 0.6, x1 - 0.7, L); g.lineTo(x1 + 0.7, L); g.quadraticCurveTo((x0 + x1) / 2 + w, L * 0.6, x0 + w, 0); g.fill();
  }
  const d = g.getImageData(0, 0, W, H).data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 200) d[i] = d[i + 1] = d[i + 2] = 205; // (else a dark rim round every hair)
  _sheet = new THREE.DataTexture(new Uint8Array(d.buffer), W, H); Object.assign(_sheet, { colorSpace: THREE.SRGBColorSpace, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  c.width = c.height = 0; // (Safari keeps a canvas's memory else)
  return _sheet;
}

const BODY = 0, BRUSH = 1, EAR = 2, FIXED = 3; // (what a vertex belongs to: the coat, the tail, the ears and their brush, a colour of its own)
const _skins = {};
/** The skin at rest: { pos, nor, uv, idx, tone, bone, weight }, made once for each season. tone: part, white, shade, legs, edge, flank | part, hex */
function buildSkin(cold) {
  if (_skins[cold]) return _skins[cold];
  const phone = QUALITY.mobile, cell = phone ? 0.0082 : 0.0056, pos = [], nor = [], uv = [], idx = [], tone = [], bone = [], weight = [];
  const put = (p, n, t, q, from) => { pos.push(...p); nor.push(...n); uv.push(t[0], t[1]); tone.push(...q); from(p); return pos.length / 3 - 1; };
  const on = (i, k = 1, j = 0) => () => { bone.push(i, j, 0); weight.push(k, 1 - k, 0); };
  const skinned = ([x, y, z]) => { const w = new Map(); for (const l of LIMBS) { const q = 1 / Math.max(0.0004, limbAt(l, x, y, z) + 0.004) ** 3; w.set(l[4], Math.max(w.get(l[4]) || 0, q)); } const top = [...w].sort((a, b) => b[1] - a[1]).slice(0, 3), sum = top.reduce((s, q) => s + q[1], 0); for (let i = 0; i < 3; i++) { bone.push(top[i]?.[0] ?? 0); weight.push((top[i]?.[1] ?? 0) / sum); } };
  const nearest = (x, y, z) => { let best = null, d = 1; for (const l of LIMBS) { const e = limbAt(l, x, y, z); if (e < d) { d = e; best = l; } } return best; };
  // the pattern: white from the chin over the breast to the belly and inside the legs, its edge sharp; above it a warm seam
  const pattern = ([x, y, z], [nx, ny, nz]) => {
    const zone = nearest(x, y, z)[5], inner = -nx * Math.sign(x), shade = Math.max(-1, Math.min(1, ny * 0.9 + 0.35 * wob(x * 1.7, y * 1.7, z * 1.7)));
    let white = 0, legs = 0, edge = 0, flank = 0;
    if (zone === 'trunk' || zone === 'neck') { const under = -ny * 0.95 + (z > 0.025 ? Math.max(0, nz) * 0.75 : 0) - (z < -0.07 ? 0.25 : 0); white = step(0.3, 0.46, under); edge = step(-0.05, 0.3, under) * (1 - white); flank = step(0.95, 0.4, ny); } else if (zone === 'haunch') { white = step(0.25, 0.6, inner) * step(-0.075, -0.055, z); legs = 0.65 * step(0.055, 0.03, y); flank = 0.8; edge = 0.5 * step(0.06, 0.035, y); } else if (zone === 'arm') { white = step(0.3, 0.65, inner); legs = 0.75; } else if (zone === 'head') { white = step(0.38, 0.62, -ny) * step(0.123, 0.118, z); white = Math.max(white, 0.55 * step(0.108, 0.114, z) * step(0.0855, 0.083, y)); legs = 0.3 + 0.35 * step(0.095, 0.115, z); flank = 0.25; } else legs = 1;
    return [BODY, white, shade, legs, edge, flank];
  };
  // --- the surface: the lattice's cells in six tetrahedra each
  const lo = [-0.05, -0.003, -0.104], n = [0.1, 0.12, 0.234].map((v) => Math.ceil(v / cell)), F = new Float32Array((n[0] + 1) * (n[1] + 1) * (n[2] + 1)), at = new Map(), id = (i, j, k) => (k * (n[1] + 1) + j) * (n[0] + 1) + i, P = (i, a) => lo[a] + i * cell;
  for (let k = 0; k <= n[2]; k++) for (let j = 0; j <= n[1]; j++) for (let i = 0; i <= n[0]; i++) F[id(i, j, k)] = field(P(i, 0), P(j, 1), P(k, 2));
  const vertex = (a, b) => { // (where the surface crosses the edge between two corners of the lattice)
    const A = id(...a), B = id(...b), key = A < B ? A * 1e7 + B : B * 1e7 + A; if (at.has(key)) return at.get(key);
    const t = F[A] / (F[A] - F[B]), p = [0, 1, 2].map((q) => P(a[q] + (b[q] - a[q]) * t, q)), m = slope(...p), i = put(p, m, [SKIN_U(p[0], p[1]), 3 * p[2] - p[1]], pattern(p, m), skinned); at.set(key, i); return i;
  };
  const T = [[0, 5, 1, 6], [0, 1, 2, 6], [0, 2, 3, 6], [0, 3, 7, 6], [0, 7, 4, 6], [0, 4, 5, 6]], C = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
  const face = (a, b, c) => { if (a === b || b === c || a === c) return; const q = (v, k) => pos[v * 3 + k], ux = q(b, 0) - q(a, 0), uy = q(b, 1) - q(a, 1), uz = q(b, 2) - q(a, 2), vx = q(c, 0) - q(a, 0), vy = q(c, 1) - q(a, 1), vz = q(c, 2) - q(a, 2); if ((uy * vz - uz * vy) * nor[a * 3] + (uz * vx - ux * vz) * nor[a * 3 + 1] + (ux * vy - uy * vx) * nor[a * 3 + 2] >= 0) idx.push(a, b, c); else idx.push(a, c, b); };
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
    const v = C.map(([a, b, c]) => F[id(i + a, j + b, k + c)]); if (v.every((q) => q > 0) || v.every((q) => q < 0)) continue;
    for (const t of T) { const c = t.map((q) => [i + C[q][0], j + C[q][1], k + C[q][2]]), ins = [], out = []; t.forEach((q, m) => (v[q] < 0 ? ins : out).push(m)); if (ins.length === 1 || out.length === 1) { const [o] = ins.length === 1 ? ins : out, r = ins.length === 1 ? out : ins; face(...r.map((q) => vertex(c[o], c[q]))); } else if (ins.length === 2) { const a = vertex(c[ins[0]], c[out[0]]), b = vertex(c[ins[0]], c[out[1]]), d = vertex(c[ins[1]], c[out[0]]), e = vertex(c[ins[1]], c[out[1]]); face(a, b, d); face(b, e, d); } }
  }
  const skins = idx.length / 3;
  // --- a tuft of hairs: a card from p along `flow`, turned about it by `roll`, lit like the skin below it
  const tuft = (p, m, flow, L, wide, q, from, roll = 0, tip = q, slim = false) => {
    const l = Math.hypot(...flow), d = flow.map((v) => v / l), a = [d[1] * m[2] - d[2] * m[1], d[2] * m[0] - d[0] * m[2], d[0] * m[1] - d[1] * m[0]], al = Math.hypot(...a) || 1, b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]], s = a.map((v, i) => ((v * Math.cos(roll) + b[i] * Math.sin(roll)) / al) * wide * 0.5), u = (262 + 62 * (idx.length % 4)) / 512, v = pos.length / 3;
    for (const [i, j] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) put(p.map((c, k) => c + s[k] * i + d[k] * L * j), m, [u + (slim ? 0.3 + 0.2 * (i + 1) : (i + 1) / 2) * (60 / 512), (slim ? 0.18 : 0.01) + (slim ? 0.81 : 0.98) * j], j ? tip : q, () => from(p));
    idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
  };
  // --- the tail: a slim core, the hairs parted to both sides, longest past its middle, running out to a point
  const long = cold ? 1 : 0.84, REACH = TAILS * TAIL_L, y0 = 0.064, z0 = -0.08, ROWS = phone ? 12 : 16, SEG = phone ? 7 : 9, base = pos.length / 3, tailBone = (k) => { const f = Math.min(TAILS - 1.001, Math.max(0, k * TAILS - 0.5)), i = Math.floor(f); return on(TAIL + i, 1 - (f - i), TAIL + i + 1); };
  const bush = (k) => (0.45 + 0.55 * step(0, 0.35, k)) * (1 - 0.3 * step(0.8, 1, k)), core = (k, a) => { const r = (0.0098 + 0.0045 * step(0.05, 0.4, k)) * (1 - 0.75 * step(0.72, 1, k)); return [Math.cos(a) * r * 1.15 * long, y0 + Math.sin(a) * r * 0.75 * long, z0 - k * REACH]; };
  for (let i = 0; i <= ROWS; i++) for (let j = 0; j <= SEG; j++) { const k = i / ROWS, a = (j / SEG) * Math.PI * 2; put(core(k, a), [Math.cos(a), Math.sin(a), 0], [0.04 + (0.4 * j) / SEG, k * 1.4], [BRUSH, 0, 0.75, 0, 0, 0], tailBone(k)); if (i < ROWS && j < SEG) { const q = base + i * (SEG + 1) + j; idx.push(q, q + 1, q + SEG + 1, q + 1, q + SEG + 2, q + SEG + 1); } }
  for (let i = 0, N = phone ? 330 : 1500; i < N; i++) {
    const k = 0.02 + 0.97 * rnd(i), a = rnd(i + 0.31) * Math.PI * 2, wide = Math.abs(Math.cos(a)), p = core(k, a), m = [Math.cos(a), Math.sin(a), -0.15], L = (0.026 + 0.015 * rnd(i + 0.5)) * bush(k) * long * (0.75 + 0.4 * wide), t = rnd(i + 0.2) - 0.5;
    tuft([p[0] * 0.8, y0 + (p[1] - y0) * 0.8, p[2]], m, [m[0] * 0.85, m[1] * 0.66, -0.55 - 0.55 * rnd(i + 0.7) - 2.2 * step(0.84, 1, k)], L, (phone ? 0.019 : 0.0125) * (0.8 + 0.4 * rnd(i + 0.9)), [BRUSH, 0, 0.55 + 0.4 * t, 0, 0, 0], tailBone(k), 2.2 * (rnd(i + 0.6) - 0.5), [BRUSH, 0, -0.35 + 0.8 * t, 0, 0, 0]);
  }
  // --- the coat: short on the face and the legs, none on the paws and the snout
  for (let i = 0, N = phone ? 420 : 2300; i < N; i++) {
    const f = Math.floor(rnd(i + 0.13) * skins) * 3, v = idx[f], p = [0, 1, 2].map((c) => (pos[v * 3 + c] + pos[idx[f + 1] * 3 + c] + pos[idx[f + 2] * 3 + c]) / 3), m = [nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]], limb = nearest(...p), zone = limb[5];
    if (zone === 'foot' || p[2] > 0.108 || (zone === 'head' && Math.hypot(Math.abs(p[0]) - 0.0165, p[1] - 0.0915, p[2] - 0.0965) < 0.0082)) continue; // (none in the eyes)
    const legs = zone === 'leg' || zone === 'arm' || zone === 'haunch', run = legs ? limb[2].map((c, q) => c - limb[0][q]) : zone === 'head' ? [0, -0.1, -1] : zone === 'neck' ? [0, -0.5, -0.8] : [0, -0.28, -1], rl = Math.hypot(...run), d = run.map((c) => c / rl), off = d[0] * m[0] + d[1] * m[1] + d[2] * m[2], lift = 0.3 + 0.25 * rnd(i + 0.77), small = zone === 'head' ? 0.5 : zone === 'leg' ? 0.55 : 1, q = [...tone.slice(v * 6, v * 6 + 6)]; q[2] += 0.7 * (rnd(i + 0.8) - 0.5);
    tuft(p.map((c, j) => c - m[j] * 0.0008), m, d.map((c, j) => c - m[j] * off + m[j] * lift), (0.0085 + 0.005 * rnd(i + 0.4)) * small * (cold ? 1.15 : 0.95), (phone ? 0.012 : 0.0078) * (0.4 + 0.6 * small), q, () => { for (let c = 0; c < 3; c++) { bone.push(bone[v * 3 + c]); weight.push(weight[v * 3 + c]); } }, 0.5 * (rnd(i + 0.6) - 0.5));
  }
  // --- toes, ears, eyes, nose, whiskers
  const fixed = (hex) => [FIXED, hex, 0, 0, 0, 0];
  const stick = (a, b, ra, rb, q, from, sides = 4) => { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), u = Math.abs(d[1] / l) > 0.8 ? [1, 0, 0] : [0, 1, 0], s = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], sl = Math.hypot(...s), e = s.map((v) => v / sl), f = [(d[1] * e[2] - d[2] * e[1]) / l, (d[2] * e[0] - d[0] * e[2]) / l, (d[0] * e[1] - d[1] * e[0]) / l], o = pos.length / 3; for (let i = 0; i < sides; i++) { const g = (i / sides) * Math.PI * 2, m = e.map((v, k) => v * Math.cos(g) + f[k] * Math.sin(g)); for (const [p, r] of [[a, ra], [b, rb]]) put(p.map((v, k) => v + m[k] * r), m, PLAIN, q, from); } for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; idx.push(o + i * 2, o + j * 2, o + i * 2 + 1, o + j * 2, o + j * 2 + 1, o + i * 2 + 1); } };
  const orb = (c, r, q, from, sx = 1, sy = 1, sz = 1, w = 10, h = 7) => { const g = new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz), A = g.attributes, o = pos.length / 3; for (let i = 0; i < A.position.count; i++) put([A.position.getX(i) + c[0], A.position.getY(i) + c[1], A.position.getZ(i) + c[2]], [A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i)], PLAIN, q, from); for (const i of g.index.array) idx.push(o + i); g.dispose(); };
  for (const [s, o] of [[1, 0], [-1, 1]]) {
    const { ankle } = LEG, { wrist } = FRONT, leg = [BODY, 0, 0.25, 1, 0, 0], claw = fixed(0x1d1714);
    for (let i = 0; i < 5; i++) { const f = (i - 2) / 2, x = s * (ankle[0] + 0.002 + f * 0.0044), z = ankle[2] + 0.035, L = 0.0125 - 0.004 * f * f, tip = [x + s * f * 0.003, 0.0032, z + L]; stick([x, 0.0052, z], tip, 0.002, 0.0014, leg, on(FOOT + o)); stick([tip[0], tip[1] + 0.0006, tip[2] - 0.0006], [tip[0], 0.0004, tip[2] + 0.0042], 0.0009, 0.0001, claw, on(FOOT + o), 3); }
    for (let i = 0; i < 4; i++) { const f = (i - 1.5) / 1.5, x = s * (wrist[0] + f * 0.0032), z = wrist[2] + 0.009, tip = [x + s * f * 0.002, 0.0028, z + 0.0092 - 0.002 * f * f]; stick([x, 0.0052, z - 0.001], tip, 0.0016, 0.0011, leg, on(PAW + o)); stick([tip[0], tip[1] + 0.0005, tip[2] - 0.0005], [tip[0], 0.0004, tip[2] + 0.0036], 0.0008, 0.0001, claw, on(PAW + o), 3); }
    // the ear: a pointed leaf, hollow in front, the brush growing out of its upper half
    const H = 0.0215, R = 6, foot = [s * 0.0112, 0.1062, 0.0795], out = 0.55, lean = 0.2, tilt = 0.2, ear = (u, v, back) => { const w = 0.0074 * Math.sin(Math.PI * Math.min(1, 0.24 + 0.76 * v)) ** 0.75 * (1 - 0.12 * v), x = u * w, z = -0.0042 * (1 - u * u) * (1 - v * 0.7) - (back ? 0.0007 : 0), y = v * H, x1 = x * Math.cos(tilt) + y * Math.sin(tilt), y1 = y * Math.cos(tilt) - x * Math.sin(tilt), z1 = z - y1 * lean, c = Math.cos(out), q = Math.sin(out); return [foot[0] + s * (x1 * c + z1 * q), foot[1] + y1, foot[2] + z1 * c - x1 * q * 0.6]; };
    for (const back of [0, 1]) { const b = pos.length / 3, N = phone ? 3 : 4; for (let r = 0; r <= R; r++) for (let k = 0; k <= N; k++) { const u = (k / N) * 2 - 1, v = r / R, m = [s * (0.5 + 0.4 * u * (back ? 1 : -1)), 0.25, back ? -0.7 : 0.8]; put(ear(u, v, back), m, [0.1 + 0.05 * k, v * 0.3], back || Math.abs(u) > 0.9 ? [EAR, 0, 0.2, 0, 0, 0] : [EAR, 0.16 * (1 - v), -0.6 + 0.5 * v, 0, 0, 0], on(HEAD)); if (r < R && k < N) { const q = b + r * (N + 1) + k; idx.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1); } } }
    for (let i = 0, N = phone ? 7 : 12; i < N; i++) { const u = (rnd(i + 0.4 + o * 20) - 0.5) * 1.7, v = 0.72 + 0.26 * ((i + 0.5) / N), p = ear(u * 0.5, v, 1), L = cold ? 0.012 + 0.018 * rnd(i + 0.8) ** 1.4 : 0.006 + 0.002 * rnd(i + 0.8); tuft(p, [s * 0.4, 0.3, i % 2 ? -0.7 : 0.7], [s * (0.17 + 0.1 * u), 1, -0.24 - 0.2 * rnd(i + 0.3)], L, 0.005, [EAR, 0, 0.1, 0, 0, 0], on(HEAD), 1.6 * (rnd(i + 0.6) - 0.5), [EAR, 0, 0.5, 0, 0, 0], true); }
    // the eye: large and black, a thin pale ring round it, the light in it
    const ex = (() => { let x = 0.026; while (x > 0.004 && field(x, 0.092, 0.0965) > 0) x -= 0.0003; return x; })(), look = slope(ex, 0.092, 0.0965), eye = (deep, r, flat, q, sides) => { const o = pos.length / 3; orb([0, 0, 0], r, q, on(HEAD), 1, 1, 1, sides, Math.ceil(sides * 0.6)); for (let i = o * 3; i < pos.length; i += 3) { const p = pos.slice(i, i + 3), d = p[0] * look[0] + p[1] * look[1] + p[2] * look[2], m = [s, 1, 1]; for (let c = 0; c < 3; c++) { pos[i + c] = m[c] * ([ex, 0.092, 0.0965][c] + p[c] + look[c] * (d * (flat - 1) - deep)); nor[i + c] *= m[c]; } } };
    eye(0.0012, 0.0058, 0.32, [BODY, 0.12, -1, 0.4, 0, 0], phone ? 8 : 12); eye(0.0012, 0.005, 0.55, fixed(0x0d0807), phone ? 8 : 12); orb([s * (ex + 0.0011), 0.094, 0.098], 0.00065, fixed(0xffffff), on(HEAD), 1, 1, 1, 5, 4);
    for (let i = 0; i < 5; i++) { const a = [s * 0.0058, 0.0836 - 0.0009 * (i % 3), 0.1135 - 0.001 * i], b = [s * (0.028 + 0.004 * rnd(i)), 0.089 - 0.0048 * i, 0.114 - 0.006 * (i % 3)], v = pos.length / 3; for (const [p, dy] of [[a, 0.00018], [a, -0.00018], [b, 0]]) put([p[0], p[1] + dy, p[2]], [s * 0.5, 0.8, 0.3], PLAIN, fixed(0x1c1512), on(HEAD)); idx.push(v, v + 1, v + 2); }
  }
  orb([0, 0.0862, 0.1213], 0.0025, fixed(0x3b2522), on(HEAD), 1.15, 0.85, 0.7, 7, 5);
  const same = new Uint8Array(pos.length / 3); for (let i = 1; i < same.length; i++) same[i] = [0, 1, 2].every((k) => bone[i * 3 + k] === bone[i * 3 - 3 + k] && weight[i * 3 + k] === weight[i * 3 - 3 + k]) ? 1 : 0; // (moves like the vertex before it)
  return (_skins[cold] = { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), idx, tone: new Float32Array(tone), bone: new Uint8Array(bone), weight: new Float32Array(weight), same });
}

/** The skin in one coat, the winter's greyer on the flanks */
function colours(S, coat, cold) {
  const n = S.pos.length / 3, out = new Float32Array(n * 3), K = Object.fromEntries(Object.entries(COATS[coat] || COATS.red).map(([k, v]) => [k, new THREE.Color(v)])), white = new THREE.Color(0xfbf9f4), pale = new THREE.Color(0xd9b48c), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const o = i * 6, part = S.tone[o], a = S.tone[o + 1], shade = S.tone[o + 2], legs = S.tone[o + 3], edge = S.tone[o + 4], flank = S.tone[o + 5];
    if (part === FIXED) c.setHex(a); else {
      if (part === BRUSH) c.copy(K.tail); else if (part === EAR) c.copy(K.ears); else { c.copy(K.fur); if (shade > 0) c.lerp(K.back, Math.min(1, shade)); if (cold) c.lerp(K.winter, 0.85 * flank); c.lerp(K.edge, edge * (cold ? 0.55 : 0.9)); c.lerp(K.legs, legs); }
      if (part !== BODY && shade > 0) c.multiplyScalar(1 - 0.45 * shade); else if (shade < 0) c.lerp(pale, 0.22 * Math.min(1, -shade));
      if (a > 0) c.lerp(white, Math.min(1, a));
    }
    out.set([c.r, c.g, c.b], i * 3);
  }
  return out;
}

// Two bones reaching for a spot in the plane of the stride: [z, y] of the root, the lengths and the angles at rest
const reachOf = (a, b, c) => ({ l1: Math.hypot(b[2] - a[2], b[1] - a[1]), l2: Math.hypot(c[2] - b[2], c[1] - b[1]), r1: Math.atan2(b[1] - a[1], b[2] - a[2]), r2: Math.atan2(c[1] - b[1], c[2] - b[2]) });
const HIND = reachOf(LEG.hip, LEG.knee, LEG.ankle), FORELIMB = reachOf(FRONT.shoulder, FRONT.elbow, FRONT.wrist);
/** out: [mid z, mid y, end z, end y, pitch of the first bone, of the second]; way 1: bent forwards (the knee), -1: back (the elbow) */
function bend(o, z0, y0, z1, y1, way, out) {
  const D = Math.hypot(z1 - z0, y1 - y0) || 1e-6, d = Math.max(Math.abs(o.l1 - o.l2) + 1e-4, Math.min(o.l1 + o.l2 - 1e-4, D)), uz = (z1 - z0) / D, uy = (y1 - y0) / D, a = (o.l1 * o.l1 - o.l2 * o.l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, o.l1 * o.l1 - a * a)) * way;
  out[0] = z0 + uz * a - uy * h; out[1] = y0 + uy * a + uz * h; out[2] = z0 + uz * d; out[3] = y0 + uy * d; out[4] = o.r1 - Math.atan2(out[1] - y0, out[0] - z0); out[5] = o.r2 - Math.atan2(out[3] - out[1], out[2] - out[0]);
  return out;
}
// One bound in eight pictures: the push of the hind feet, stretched through the air, down on the fore feet, the back arched, the
// hind feet set down ahead of them. (m and rad; the arms' and legs' spots seen from the shoulder and the hip, up from the ground)
const BOUND = {
  y: [0.01, 0.032, 0.041, 0.031, 0.017, 0.014, 0.004, 0.001], pitch: [-0.42, -0.26, -0.02, 0.24, 0.34, 0.2, -0.08, -0.32], arch: [-0.08, -0.16, -0.12, 0.04, 0.24, 0.62, 0.66, 0.26],
  foreZ: [0.04, 0.056, 0.062, 0.056, 0.036, -0.02, -0.03, 0.01], foreY: [0.05, 0.075, 0.075, 0.04, 0.0095, 0.0095, 0.025, 0.04], hindZ: [-0.062, -0.078, -0.07, -0.04, 0, 0.05, 0.066, 0.006], hindY: [0.026, 0.062, 0.078, 0.07, 0.055, 0.034, 0.0135, 0.0135], foot: [1.0, 1.5, 1.4, 0.9, 0.5, 0.1, 0, 0.15]
};
const at8 = (l, p) => { const f = ((p % 1) + 1) % 1 * 8, i = Math.floor(f), t = f - i, a = l[(i + 7) % 8], b = l[i], c = l[(i + 1) % 8], d = l[(i + 2) % 8]; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
const TAIL_ALERT = [0.55, 0.85, 1.15, 1.3, 1.25, 1.0, 0.65, 0.3], TAIL_SIT = [0.7, 1.3, 1.75, 1.95, 1.85, 1.4, 0.75, 0.15], TAIL_RUN = [0.12, 0.1, 0.06, 0.02, 0, -0.02, -0.04, -0.06], TAIL_CLIMB = [0.1, 0.06, 0.03, 0.02, 0.02, 0.04, 0.06, 0.08];

export function createSquirrel(coat = 'red', { winter = isWinter() } = {}) {
  const S = buildSkin(winter ? 1 : 0), n = S.pos.length / 3, root = new THREE.Group(), geo = new THREE.BufferGeometry(), pos = new Float32Array(S.pos), nor = new Float32Array(S.nor);
  root.name = 'Squirrel';
  const P = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), N = new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', P); geo.setAttribute('normal', N); geo.setAttribute('uv', new THREE.BufferAttribute(S.uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(colours(S, coat, winter), 3)); geo.setIndex(S.idx);
  const mat = new THREE.MeshLambertNodeMaterial({ vertexColors: true, map: hairSheet(), alphaTest: 0.38, side: THREE.DoubleSide }); mat.normalNode = normalize(normalViewGeometry); // (a hair seen from behind is lit like the coat it lies on)
  const skin = new THREE.Mesh(geo, mat); skin.castShadow = true; skin.receiveShadow = true; skin.frustumCulled = false; root.add(skin);
  const nut = kit(0.6)([ball(0.0078, 0x6e4526, 0, 0, 0, 1, 1.12, 1)], root);
  // the joints: where each is, how it is pitched and turned; its matrix takes the skin from the rest pose there
  const Q = JOINTS.length, M = new Float32Array(Q * 12), J = new Float32Array(Q * 5), b = [0, 0, 0, 0, 0, 0];
  const set = (i, x, y, z, pitch, yaw = 0) => { const o = i * 5; J[o] = x; J[o + 1] = y; J[o + 2] = z; J[o + 3] = pitch; J[o + 4] = yaw; };
  const from = (i, r, out) => { const o = i * 5, c = Math.cos(J[o + 3]), s = Math.sin(J[o + 3]), y = r[1] - JOINTS[i][1], z = r[2] - JOINTS[i][2]; out[0] = J[o + 1] + y * c - z * s; out[1] = J[o + 2] + y * s + z * c; return out; }; // [y, z] of a spot that hangs on a joint
  const follow = () => {
    for (let i = 0; i < Q; i++) { const o = i * 5, m = i * 12, cp = Math.cos(J[o + 3]), sp = Math.sin(J[o + 3]), cy = Math.cos(J[o + 4]), sy = Math.sin(J[o + 4]), [x, y, z] = JOINTS[i]; M[m] = cy; M[m + 1] = sy * sp; M[m + 2] = sy * cp; M[m + 4] = 0; M[m + 5] = cp; M[m + 6] = -sp; M[m + 8] = -sy; M[m + 9] = cy * sp; M[m + 10] = cy * cp; for (let r = 0; r < 3; r++) M[m + r * 4 + 3] = J[o + r] - M[m + r * 4] * x - M[m + r * 4 + 1] * y - M[m + r * 4 + 2] * z; }
    const { bone, weight, same } = S, sp = S.pos, sn = S.nor; let a = 1, b = 0, c = 0, d = 0, e = 1, f = 0, g = 0, h = 0, k = 1, x0 = 0, y0 = 0, z0 = 0; // (the joints' matrices blended for this vertex)
    for (let v = 0, i = 0; i < n; i++, v += 3) {
      if (!same[i]) { a = b = c = d = e = f = g = h = k = x0 = y0 = z0 = 0; for (let q = v; q < v + 3; q++) { const w = weight[q]; if (w < 0.004) continue; const o = bone[q] * 12; a += w * M[o]; b += w * M[o + 1]; c += w * M[o + 2]; x0 += w * M[o + 3]; d += w * M[o + 4]; e += w * M[o + 5]; f += w * M[o + 6]; y0 += w * M[o + 7]; g += w * M[o + 8]; h += w * M[o + 9]; k += w * M[o + 10]; z0 += w * M[o + 11]; } }
      const x = sp[v], y = sp[v + 1], z = sp[v + 2], p = sn[v], q = sn[v + 1], r = sn[v + 2];
      pos[v] = a * x + b * y + c * z + x0; pos[v + 1] = d * x + e * y + f * z + y0; pos[v + 2] = g * x + h * y + k * z + z0; nor[v] = a * p + b * q + c * r; nor[v + 1] = d * p + e * q + f * r; nor[v + 2] = g * p + h * q + k * r;
    }
    P.needsUpdate = N.needsUpdate = true;
  };
  let sit = 0, run = 0, climb = 0, phase = 0, t = Math.random() * 9, flick = 0, nib = 0, give = 0, frame = Math.floor(Math.random() * 4);
  const w = [0, 0], K = (l) => at8(l, phase);
  return {
    group: root,
    /** { sit: 0..1 hunched up, run: m/s, climb: 1 up a trunk, -1 head first down it, nut: in its paws, reach: stretched up for one, the paws held out, flick: the tail beats, look: rad, still, far: seen from far off (the skin less often) } */
    pose(dt, s) {
      const moves = s.run > 0.1;
      t += dt; sit = toward(sit, s.sit || 0, dt, 9); run = toward(run, moves ? 1 : 0, dt, 10); climb = toward(climb, s.climb ? 1 : 0, dt, 30); flick = toward(flick, s.flick ? 1 : 0, dt, 8); nib = toward(nib, s.nut ? 1 : 0, dt, 9); give = toward(give, s.reach ? 1 : 0, dt, 9);
      if (moves) phase += (dt * (8 + 4 * s.run)) / (Math.PI * 2);
      if (s.far && ++frame % 4) return;
      const still = 1 - run, up = sit * still, low = mix(1, 0.22, climb), hang = climb * still, breath = 0.012 * Math.sin(t * 7) * still, chew = Math.sin(t * 25) * nib * up;
      // the trunk: on all fours the back a low arch; hunched up on its haunches, the back round, the head level
      const pitch = K(BOUND.pitch) * run * mix(1, 0.3, climb), arch = K(BOUND.arch) * run * mix(1, 0.55, climb), high = up * give, pelvis = mix(-0.34, -1.08, up) - 0.14 * high + pitch - 0.6 * arch + 0.3 * run, waist = mix(0.02, mix(-0.86, -0.7, nib), up) - 0.32 * high + pitch + 0.1 * arch + breath, chest = mix(0.3, mix(-0.62, -0.16, nib), up) - 0.4 * high + pitch + 0.6 * arch - 0.3 * run - breath;
      const nod = mix(0.02, 0.16 + 0.12 * nib, up) - 0.4 * high + 0.25 * pitch + 0.03 * chew + hang * -0.5, turn = ((s.look || 0) + (s.still ? 0 : 0.35 * Math.sin(t * 0.9) * Math.sin(t * 0.37 + 1))) * still * (1 - 0.7 * nib);
      set(HIP, 0, mix(mix(0.054, 0.06, run), 0.0355, up) + 0.012 * high + K(BOUND.y) * run * low - 0.012 * climb, mix(-0.06, -0.046, up), pelvis);
      from(HIP, JOINTS[WAIST], w); set(WAIST, 0, w[0], w[1], waist); from(WAIST, JOINTS[CHEST], w); set(CHEST, 0, w[0], w[1], chest); from(CHEST, JOINTS[HEAD], w); set(HEAD, 0, w[0], w[1], nod, turn);
      const mouthY = J[HEAD * 5 + 1] - 0.004 - 0.05 * Math.sin(nod), mouthZ = J[HEAD * 5 + 2] + 0.047, wide = climb * 0.014;
      for (let k = 0; k < 2; k++) {
        const q = k ? -1 : 1, lag = (k ? 0.03 : -0.02) * run, p = phase + lag; // (the feet not quite together)
        from(HIP, LEG.hip, w); const hy = w[0], hz = w[1], back = s.climb < 0 ? climb : 0;
        const fz = mix(mix(LEG.ankle[2] + 0.006, -0.043, up), hz + at8(BOUND.hindZ, p) * mix(1, 0.75, climb) - 0.012 * climb, run), fy = mix(LEG.ankle[1], at8(BOUND.hindY, p) * mix(1, 0.3, climb) + 0.0095 * climb, run), heel = mix(0, at8(BOUND.foot, p) * (1 - climb), run);
        bend(HIND, hz, hy, fz, fy, 1, b); const x = LEG.hip[0] + 0.002 * up + wide * 0.5;
        set(THIGH + k, q * x, hy, hz, b[4]); set(SHIN + k, q * (LEG.knee[0] + 0.004 * up + wide), b[1], b[0], b[5]); set(FOOT + k, q * (LEG.ankle[0] + 0.002 * up + wide * 1.3), b[3], b[2], heel, q * (0.12 + back * 2.5));
        from(CHEST, FRONT.shoulder, w); const sy = w[0], sz = w[1], pr = p + 0.02 * q;
        // the paws: on the ground; at the breast; round the nut at its mouth; held up for one
        const by = mix(mix(sy - 0.012, mouthY - 0.011 + 0.0016 * chew, nib), sy + 0.036, give), bz = mix(mix(sz + 0.03, mouthZ - 0.013, nib), sz + 0.052, give);
        const az = mix(mix(sz - 0.006, bz, up), sz + at8(BOUND.foreZ, pr) + 0.006 * climb, run), ay = mix(mix(FRONT.wrist[1], by, up), at8(BOUND.foreY, pr) * mix(1, 0.35, climb) + 0.006 * climb, run);
        bend(FORELIMB, sz, sy, az, ay, -1, b); const inward = up * (0.0045 + 0.0035 * nib), paw = mix(mix(0, mix(0.7, -0.35, nib), up), 0.9 * Math.max(0, Math.sin(phase * 6.283)) * (1 - climb), run);
        set(ARM + k, q * FRONT.shoulder[0], sy, sz, b[4]); set(FORE + k, q * (FRONT.elbow[0] - 0.002 * up + wide * 0.8), b[1], b[0], b[5]); set(PAW + k, q * (FRONT.wrist[0] - inward + wide), b[3], b[2], paw, q * (climb * 0.35 - 0.5 * nib * up));
      }
      nut.visible = !!s.nut; nut.position.set(0, mouthY - 0.0085 + 0.0016 * chew, mouthZ + 0.0035);
      // the tail: streaming out behind at the run; sitting it stands along the back, its end curled over; else half raised
      from(HIP, [0, 0.064, -0.083], w); let ty = w[0], tz = w[1];
      for (let i = 0; i < TAILS; i++) {
        const go = mix(TAIL_RUN[i], TAIL_CLIMB[i], climb) + 0.2 * (1 - 0.6 * climb) * Math.sin(phase * 6.283 - 1.2 - i * 0.5), a = mix(mix(TAIL_ALERT[i], TAIL_SIT[i], sit), go, run) + flick * 0.2 * Math.sin(t * 17 - i * 0.75) + 0.02 * Math.sin(t * 1.7 + i * 0.5) * still;
        set(TAIL + i, 0.003 * i * Math.sin(t * 1.1 + i * 0.3) * still, ty, tz, a); ty += Math.sin(a) * TAIL_L; tz -= Math.cos(a) * TAIL_L;
      }
      follow();
    }
  };
}

export function createNutcracker() {
  const add = kit(0.7), root = new THREE.Group(), body = joint(root, 0, 0.09, 0), B = 0x4a3524, D = 0x2a1f18, W = 0xf4f0e6;
  root.name = 'Nutcracker';
  const drops = []; for (let i = 0; i < 44; i++) { const a = i * 2.4, z = -0.06 + 0.14 * ((i * 0.618) % 1), y = Math.sin(a) * 0.043, x = Math.cos(a) * 0.041; if (y < 0.03) drops.push(ball(0.0055, W, x, y, z, 0.7, 0.8, 1.5)); }
  add([loft([[-0.12, 0.0, 0.016, 0.014], [-0.07, 0.0, 0.036, 0.036], [0.0, 0.0, 0.043, 0.045], [0.06, 0.008, 0.036, 0.04], [0.1, 0.03, 0.026, 0.03]], () => B, 12), ball(0.031, D, 0, 0.042, 0.115, 1, 0.95, 1.1), painted(new THREE.ConeGeometry(0.009, 0.055, 7).rotateX(Math.PI / 2 + 0.1).translate(0, 0.04, 0.17), 0x15110e), ...[1, -1].map((s) => ball(0.0045, 0x050404, s * 0.026, 0.05, 0.128)), ...drops], body);
  add([painted(new THREE.BoxGeometry(0.06, 0.006, 0.09).translate(0, 0, -0.15), D), painted(new THREE.BoxGeometry(0.062, 0.0065, 0.02).translate(0, 0, -0.193), W)], body);
  const wings = [1, -1].map((s) => { const a = joint(body, s * 0.03, 0.025, 0.02), b = joint(a, s * 0.12, 0, 0); add([painted(new THREE.SphereGeometry(0.07, 10, 6).scale(0.95, 0.09, 0.85).translate(s * 0.06, 0, -0.02), D)], a); add([painted(new THREE.SphereGeometry(0.08, 10, 6).scale(1.1, 0.07, 0.62).translate(s * 0.07, 0, -0.015), D)], b); return { a, b, s }; });
  let t = 0;
  return { group: root, pose(dt) { t += dt; const f = Math.sin(t * 24); for (const w of wings) { w.a.rotation.z = w.s * (0.15 + 0.75 * f); w.b.rotation.z = w.s * (0.1 + 0.45 * Math.sin(t * 24 - 0.8)); } } };
}
