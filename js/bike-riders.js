import * as THREE from 'three/webgpu';

// js/bike-riders.js
// What makes a person of js/pedestrians.js a rider: hands that close round a grip, and a cycling helmet.
//
// The people's hands hang open beside their thighs and turn with the forearm's one bone, so on a handlebar they stuck
// out flat beside it. riderShape() works the hold into a copy of the body's bind pose (the skeleton stays as it is): the
// forearm turns inwards along its length until the palm faces down, the fingers wrap round a grip of GRIP.r, the thumb
// under it. Where that grip runs in the arm (geometry.userData.grip: how far down the arm, how far off its line on the
// palm's side) is what PersonRig.ride needs to put it onto the bike's (rig.grip).
// The helmet is part of the same geometry, on the head's bone: no draw of its own. After photographs of today's city,
// trail and road helmets: a shell drawn down at the back, long vents, a peak in front that racers do not wear.

const ABDUCTION = 0.14, ELBOW = 0.3; // (the arms' bind pose, js/pedestrians.js)
const SHOULDER = { m: [0.185, 1.43, -0.015], f: [0.165, 1.415, -0.015] };
const FOREARM = [4, 6], HEAD = 2;
const GRIP = { r: 0.0168, at: 0.64 }; // the grip's radius; where on the arm it lies
/** The kinds of clothes in a riders' crowd (createPersonMaterial's dress.kit, PersonRig's kit) */
export const KIT = { TOWN: 0, TRAIL: 1, RACE: 2 };
/** The helmet's parts beside those of the body (js/pedestrians.js PART): the shell, its vents and straps, the peak */
export const HELMET_PART = { SHELL: 10, DARK: 11, PEAK: 12 };

const THUMB = 0.03, MITTEN = 0.0275; // (m: ahead of this lies the thumb; a lofted hand's half thickness and the grip's radius)
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** One vertex of an arm (bind pose, side 1 left, -1 right) with its normal, closed round the grip: writes p and n */
function hold(p, n, side, shoulder, { turn, mid, off }) {
  const s = Math.sin(ABDUCTION), c = Math.cos(ABDUCTION);
  const U = [side * s, -c, 0], T = [side * c, s, 0]; // along the arm, out to its side
  const v = [p[0] - side * shoulder[0], p[1] - shoulder[1], p[2] - shoulder[2]];
  let d = v[0] * U[0] + v[1] * U[1], x = v[0] * T[0] + v[1] * T[1], z = v[2];
  if (d < ELBOW) return;
  const z0 = z;
  let nd = n[0] * U[0] + n[1] * U[1], nx = n[0] * T[0] + n[1] * T[1], nz = n[2];
  // the forearm turns inwards on its way to the wrist: the thumb's side to the body, the back of the hand ahead (z)
  const a = turn * smooth(ELBOW + 0.03, 0.56, d), ca = Math.cos(a), sa = Math.sin(a);
  [x, z] = [x * ca - z * sa, x * sa + z * ca];
  [nx, nz] = [nx * ca - nz * sa, nx * sa + nz * ca];
  // the fingers, past the knuckles, round the grip under the palm, each made straight first (mid: its middle's line)
  const by = -off, level = mid(GRIP.at, 0);
  if (d > GRIP.at && z0 < THUMB) {
    const f = (d - GRIP.at) / (level - by), r = Math.max(0.006, z - by - smooth(0, 0.5, f) * (mid(d, z0) - level)), cf = Math.cos(f), sf = Math.sin(f);
    d = GRIP.at + r * sf;
    z = by + r * cf;
    [nd, nz] = [nd * cf + nz * sf, nz * cf - nd * sf];
  }
  // (nothing inside the grip: the thumb, which lies across the palm, goes under it)
  const ed = d - GRIP.at, ez = z - by, l = Math.hypot(ed, ez);
  if (d > 0.57 && l < GRIP.r && l > 1e-6) { d = GRIP.at + (ed / l) * GRIP.r; z = by + (ez / l) * GRIP.r; }
  p[0] = side * shoulder[0] + U[0] * d + T[0] * x; p[1] = shoulder[1] + U[1] * d + T[1] * x; p[2] = shoulder[2] + z;
  n[0] = U[0] * nd + T[0] * nx; n[1] = U[1] * nd + T[1] * nx; n[2] = nz;
}

/** Where the grip runs: { d: from the elbow along the forearm, off: from its line towards the palm } (m, before the scale) */
const gripOf = (off) => ({ d: GRIP.at - ELBOW, off });

/**
 * The middle of a model's fingers in the bind pose, as they hang a little curled, each its own way: how far off the arm's
 * line, over the way down it (d) and across the hand (w), a quadratic through their vertices (least squares)
 */
function fingerLine(position, bones, shoulder) {
  const s = Math.sin(ABDUCTION), c = Math.cos(ABDUCTION), A = Array.from({ length: 6 }, () => new Array(7).fill(0));
  const row = (d, w) => { const e = (d - 0.68) * 20, f = w * 20; return [1, e, f, e * f, e * e, f * f]; };
  for (let i = 0; i < position.count; i++) {
    if (bones(i) !== FOREARM[0]) continue;
    const x = position.getX(i) - shoulder[0], y = position.getY(i) - shoulder[1], w = position.getZ(i) - shoulder[2], d = x * s - y * c;
    if (d < 0.635 || w > THUMB) continue;
    const q = row(d, w), v = x * c + y * s;
    for (let a = 0; a < 6; a++) { for (let b = 0; b < 6; b++) A[a][b] += q[a] * q[b]; A[a][6] += q[a] * v; }
  }
  for (let a = 0; a < 6; a++) { // (Gauss, the matrix positive)
    const p = A[a][a] || 1;
    for (let b = a; b < 7; b++) A[a][b] /= p;
    for (let k = 0; k < 6; k++) if (k !== a) { const f = A[k][a]; for (let b = a; b < 7; b++) A[k][b] -= f * A[a][b]; }
  }
  return (d, w) => row(d, w).reduce((sum, q, i) => sum + q * A[i][6], 0);
}

/**
 * A figure's geometry (js/person-models.js, a converted model; `female`: its bind pose) with hands that hold a grip;
 * everything else is shared with the model's own. Kept on the geometry: every rider of that figure has the same.
 */
export function ridingModel(geometry, female) {
  if (geometry.userData.riding) return geometry.userData.riding;
  const g = new THREE.BufferGeometry(), skin = geometry.attributes.skin, shoulder = female ? SHOULDER.f : SHOULDER.m;
  const boneOf = (i) => Math.round(skin.getZ(i) > 0.5 ? skin.getY(i) : skin.getX(i));
  const mid = fingerLine(geometry.attributes.position, boneOf, shoulder), o = { turn: Math.PI / 2, mid, off: 0.0085 + GRIP.r - mid(GRIP.at, 0) };
  for (const [name, a] of Object.entries(geometry.attributes)) g.setAttribute(name, a);
  const pos = geometry.attributes.position.clone(), nor = geometry.attributes.normal.clone(), p = [], n = [];
  for (let i = 0; i < pos.count; i++) {
    const k = FOREARM.indexOf(boneOf(i));
    if (k < 0) continue;
    p[0] = pos.getX(i); p[1] = pos.getY(i); p[2] = pos.getZ(i); n[0] = nor.getX(i); n[1] = nor.getY(i); n[2] = nor.getZ(i);
    hold(p, n, k ? -1 : 1, shoulder, o);
    pos.setXYZ(i, ...p); nor.setXYZ(i, ...n);
  }
  g.setAttribute('position', pos);
  g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(nor.array, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 127)), 3, true)); // (8 bits: a quarter of the memory)
  g.setIndex(geometry.index);
  g.boundingSphere = geometry.boundingSphere;
  g.userData.grip = gripOf(o.off);
  geometry.userData.riding = g;
  return g;
}

// The helmet's shell in the head's bind pose: rows from the rim to the crown, half widths and front & back lengths
function buildHelmet(near) {
  const pos = [], nor = [], part = [], index = [];
  const cols = near ? 18 : 8, rows = near ? 6 : 3;
  // (a in turns of the ring, 0 to the left, a quarter ahead; v from the rim to the crown; widest a little over the rim)
  const at = (a, v, lift = 0) => {
    const c = Math.cos(a * Math.PI * 2), s = Math.sin(a * Math.PI * 2);
    const rim = 1.672 + 0.014 * Math.max(0, s) - 0.05 * Math.max(0, -s) ** 1.5 - 0.012 * Math.abs(c), up = Math.sin((v * Math.PI) / 2);
    const out = Math.cos((v * Math.PI) / 2) ** 0.9 * (0.94 + 0.4 * v), front = s > 0 ? 0.133 : 0.137;
    return [(0.101 + lift) * c * out, rim + (1.785 + lift - rim) * up, -0.012 + (front + lift) * s * out];
  };
  const normal = (p) => { const q = [p[0] / 0.0117, (p[1] - 1.66) / 0.0165, (p[2] + 0.012) / 0.0195], l = Math.hypot(...q); return q.map((x) => x / l); };
  const add = (p, id, n = normal(p)) => { pos.push(...p); nor.push(...n); part.push(id); return part.length - 1; };
  const quad = (a, b, c, d) => index.push(a, b, c, a, c, d);
  const crown = 0.97;
  const grid = Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: cols }, (_, k) => add(at(k / cols, (r / rows) * crown), HELMET_PART.SHELL)));
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) { const j = (k + 1) % cols; quad(grid[r][k], grid[r + 1][k], grid[r + 1][j], grid[r][j]); }
  // the vents: long drops lying on the shell, [turn, v] at their low and high ends and half their width; two rows ahead
  // and at the sides, a few behind
  if (near) for (const [a0, v0, a1, v1, w] of [[0.2, 0.3, 0.17, 0.74, 0.0085], [0.245, 0.34, 0.235, 0.7, 0.007], [0.115, 0.26, 0.06, 0.66, 0.0095], [0.02, 0.24, -0.05, 0.6, 0.0095], [-0.09, 0.2, -0.13, 0.62, 0.0095], [-0.2, 0.24, -0.215, 0.6, 0.0085]]) {
    for (const s of [1, -1]) {
      const turn = (a) => (s > 0 ? a : 0.5 - a), end = (t) => at(turn(a0 + (a1 - a0) * t), v0 + (v1 - v0) * t, 0.0022);
      const A = end(0), B = end(1), run = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], ids = [];
      for (const [t, k] of [[0, 0], [0.22, 1], [0.6, 0.8], [1, 0]]) {
        const p = end(t), n = normal(p), x = [n[1] * run[2] - n[2] * run[1], n[2] * run[0] - n[0] * run[2], n[0] * run[1] - n[1] * run[0]], l = Math.hypot(...x) || 1;
        for (const e of k ? [-1, 1] : [0]) ids.push(add(p.map((q, i) => q + (x[i] / l) * e * k * w), HELMET_PART.DARK, n));
      }
      index.push(ids[0], ids[1], ids[2], ids[5], ids[4], ids[3]);
      quad(ids[1], ids[3], ids[4], ids[2]);
    }
  }
  const top = add([0, 1.7845, -0.012], HELMET_PART.SHELL, [0, 1, 0]);
  for (let k = 0; k < cols; k++) index.push(grid[rows][k], top, grid[rows][(k + 1) % cols]);
  // its lower edge, turned in to the head
  const edge = Array.from({ length: cols }, (_, k) => { const p = at(k / cols, 0); return add([p[0] * 0.86, p[1] - 0.004, -0.012 + (p[2] + 0.012) * 0.86], HELMET_PART.DARK, [0, -1, 0]); });
  const rim = Array.from({ length: cols }, (_, k) => add(at(k / cols, 0), HELMET_PART.DARK, [0, -1, 0]));
  for (let k = 0; k < cols; k++) { const j = (k + 1) % cols; quad(rim[k], rim[j], edge[j], edge[k]); }
  if (near) {
    // the peak, seen from above and below
    for (const s of [1, -1]) {
      const row = (q) => [-0.075, -0.03, 0.03, 0.075].map((x) => { const y = 1.697 - q * 0.012 - Math.abs(x) * 0.06, z = 0.108 + q * 0.05 - Math.abs(x) * (0.42 + q * 0.3); return add([x, y - (s < 0 ? 0.002 : 0), z], HELMET_PART.PEAK, [0, s, 0.25 * s]); });
      const a = row(0), b = row(1);
      for (let i = 0; i < 3; i++) s > 0 ? quad(a[i], b[i], b[i + 1], a[i + 1]) : quad(a[i], a[i + 1], b[i + 1], b[i]);
    }
    // the straps, from both sides of the ears to the chin
    for (const s of [1, -1]) for (const z of [0.022, -0.05]) {
      const line = [[s * 0.094, 1.665, z], [s * 0.086, 1.585, z * 0.5 + 0.012], [s * 0.05, 1.508, 0.03], [0, 1.492, 0.05]], w = 0.0055;
      const strip = line.map((p) => [add([p[0], p[1], p[2] - w], HELMET_PART.DARK, [s, 0, 0]), add([p[0], p[1], p[2] + w], HELMET_PART.DARK, [s, 0, 0])]);
      for (let i = 0; i < 3; i++) s > 0 ? quad(strip[i][0], strip[i][1], strip[i + 1][1], strip[i + 1][0]) : quad(strip[i][1], strip[i][0], strip[i + 1][0], strip[i + 1][1]);
    }
  }
  return { pos, nor, part, index };
}

const shapes = new Map();
/**
 * The city people's body (js/pedestrians.js buildPersonGeometry, near: detail 1) as a rider's: hands that hold a grip, a
 * helmet on. For PersonCrowd's `shape`; its riders' rigs want `grip: RIDER_GRIP` and a kit (KIT)
 */
export function riderShape(geometry, detail) {
  if (shapes.has(geometry)) return shapes.get(geometry);
  const A = geometry.attributes, helmet = buildHelmet(detail > 0), n = A.position.count, m = helmet.part.length;
  const arrays = {};
  for (const [name, a] of Object.entries(A)) { arrays[name] = new a.array.constructor((n + m) * a.itemSize); arrays[name].set(a.array); }
  const { position: P, normal: N, femaleDelta: F, skin: S } = arrays, sk = A.skin.itemSize, p = [], q = [], b = [], c = [];
  const o = { turn: Math.PI / 2 - 0.45, mid: () => 0, off: MITTEN }; // (js/pedestrians.js HAND_TWIST)
  for (let i = 0; i < n; i++) {
    const k = FOREARM.indexOf(Math.round(S[i * sk + 2] > 0.5 ? S[i * sk + 1] : S[i * sk]));
    if (k < 0) continue;
    for (let j = 0; j < 3; j++) { p[j] = P[i * 3 + j]; q[j] = p[j] + F[i * 3 + j]; b[j] = c[j] = N[i * 3 + j]; }
    hold(p, b, k ? -1 : 1, SHOULDER.m, o);
    hold(q, c, k ? -1 : 1, SHOULDER.f, o);
    for (let j = 0; j < 3; j++) { P[i * 3 + j] = p[j]; F[i * 3 + j] = q[j] - p[j]; N[i * 3 + j] = b[j]; }
  }
  P.set(helmet.pos, n * 3);
  N.set(helmet.nor, n * 3);
  helmet.part.forEach((id, i) => { const k = (n + i) * sk; S[k] = S[k + 1] = HEAD; S[k + 2] = 0; S[k + 3] = id; });
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(A)) g.setAttribute(name, new THREE.BufferAttribute(arrays[name], a.itemSize, a.normalized));
  g.setIndex([...geometry.index.array, ...helmet.index.map((i) => i + n)]);
  g.boundingSphere = geometry.boundingSphere;
  shapes.set(geometry, g);
  return g;
}
export const RIDER_GRIP = gripOf(MITTEN);
