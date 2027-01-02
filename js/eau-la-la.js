import * as THREE from 'three/webgpu';

// js/eau-la-la.js
// The park side of the eau-là-là (Promenade 90), what js/landmark-buildings.js's plain walls do not show: after the drone
// pictures on guidle.com and davos.ch, the cadastral survey, swissSURFACE3D (2020) and SWISSIMAGE (2025):
//  - the three-storey bath house: glass set back behind timber posts, slatted screens before its floors, the roof terrace
//    under an open frame of beams with the log sauna, the whirlpool and deck chairs;
//  - the older halls' brown metal fascias over concrete piers and glass; the rows of solar panels on the roofs;
//  - the court of larch walls, 15 m high and open to the sky, that the slide turns in;
//  - the paved bathing terrace in light and dark stripes that run out into the lawn, the children's basin, and in summer
//    loungers and parasols.
// Its frame: along the bath house's front, s from 85.8/-541.9 to the south-east, o out of the front into the park.

const A = [85.8, -541.9], U = [0.66349, 0.74819], N = [-0.74819, 0.66349];
export const eauWorld = (s, o) => [A[0] + U[0] * s + N[0] * o, A[1] + U[1] * s + N[1] * o];
export const EAU_HOUSE = { s0: 5.7, s1: 35.35, front: -0.3, glass: -1.75, back: -6.9, floors: [4.7, 9.1], frame: 12.65 }; // heights over the complex's foot
export const EAU_COURT = { s0: 35.4, s1: 52, o0: -20, o1: -5.3, top: 15.5, wall: 0.45 };
// The bathing terrace's paving: the upper part before the halls, the lower one round the pool (out to `edge(s)`)
const edge = (s) => (s < 19 ? 15.6 : 15.6 - (s - 19) * 0.3);

const C = {
  post: [0.2, 0.1, 0.05], slat: [0.06, 0.043, 0.034], slatWarm: [0.15, 0.072, 0.038], beam: [0.17, 0.13, 0.1], deck: [0.3, 0.25, 0.21], log: [0.27, 0.135, 0.06], brown: [0.075, 0.048, 0.036], seam: [0.045, 0.03, 0.024],
  concrete: [0.24, 0.24, 0.23], stone: [0.27, 0.265, 0.255], stripe: [0.15, 0.147, 0.145], white: [0.66, 0.66, 0.65], blue: [0.02, 0.2, 0.5], steel: [0.5, 0.52, 0.54], solar: [0.012, 0.018, 0.045], rack: [0.3, 0.31, 0.32], dark: [0.02, 0.022, 0.025], red: [0.55, 0.05, 0.05], gravel: [0.42, 0.41, 0.38]
};

/** Faces with a colour each */
class Painter {
  constructor() { this.p = []; this.c = []; }
  quad(a, b, c, d, want, col) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const k = (u[1] * v[2] - u[2] * v[1]) * want[0] + (u[2] * v[0] - u[0] * v[2]) * want[1] + (u[0] * v[1] - u[1] * v[0]) * want[2];
    for (const q of k >= 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) { this.p.push(...q); this.c.push(...col); }
  }
  /** A box in the frame; `turn`: about its middle, `skip` 'b' the bottom */
  box(s0, s1, o0, o1, y0, y1, col, { turn = 0, skip = '' } = {}) {
    const ms = (s0 + s1) / 2, mo = (o0 + o1) / 2, cs = Math.cos(turn), sn = Math.sin(turn);
    const at = (s, o, y) => { const ds = s - ms, dq = o - mo, [x, z] = eauWorld(ms + ds * cs - dq * sn, mo + ds * sn + dq * cs); return [x, y, z]; };
    const dir = (ds, dq) => { const a = ds * cs - dq * sn, b = ds * sn + dq * cs; return [U[0] * a + N[0] * b, 0, U[1] * a + N[1] * b]; };
    this.quad(at(s0, o1, y0), at(s1, o1, y0), at(s1, o1, y1), at(s0, o1, y1), dir(0, 1), col);
    this.quad(at(s0, o0, y0), at(s1, o0, y0), at(s1, o0, y1), at(s0, o0, y1), dir(0, -1), col);
    this.quad(at(s1, o0, y0), at(s1, o1, y0), at(s1, o1, y1), at(s1, o0, y1), dir(1, 0), col);
    this.quad(at(s0, o0, y0), at(s0, o1, y0), at(s0, o1, y1), at(s0, o0, y1), dir(-1, 0), col);
    this.quad(at(s0, o0, y1), at(s1, o0, y1), at(s1, o1, y1), at(s0, o1, y1), [0, 1, 0], col);
    if (!skip.includes('b')) this.quad(at(s0, o0, y0), at(s1, o0, y0), at(s1, o1, y0), at(s0, o1, y0), [0, -1, 0], col);
  }
  mesh(material, name) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material); m.name = name; m.castShadow = m.receiveShadow = true;
    return m;
  }
}

/** A lounger at s, o on y, its head turned `turn` (0: the head towards the house) */
function lounger(P, s, o, y, turn, col, frame = C.white) {
  const c = Math.cos(turn), n = Math.sin(turn), at = (a, b) => [s + a * c - b * n, o + a * n + b * c];
  const part = (a, b0, b1, y0, y1, paint) => { const [x, z] = at(0, (b0 + b1) / 2), h = (b1 - b0) / 2; P.box(x - a, x + a, z - h, z + h, y0, y1, paint, { turn, skip: 'b' }); };
  part(0.33, -0.35, 0.95, y + 0.24, y + 0.31, frame); part(0.29, -0.33, 0.93, y + 0.31, y + 0.36, col);
  part(0.3, 0.7, 0.78, y, y + 0.24, frame); part(0.3, -0.5, -0.42, y, y + 0.24, frame);
  // the back, raised
  const q = (a, b, h) => { const [x, z] = eauWorld(...at(a, b)); return [x, y + h, z]; }, L = [q(-0.3, -0.33, 0.36), q(0.3, -0.33, 0.36), q(0.3, -0.92, 0.78), q(-0.3, -0.92, 0.78)];
  P.quad(...L, [0, 1, 0], col); P.quad(...L.map(([x, h, z]) => [x, h - 0.05, z]), [0, -1, 0], frame);
}
/** A parasol: the pole, an eight-sided cloth in one colour or two by turns */
function parasol(P, s, o, y, r, cols) {
  P.box(s - 0.03, s + 0.03, o - 0.03, o + 0.03, y, y + 2.35, C.steel, { skip: 'b' }); P.box(s - 0.3, s + 0.3, o - 0.3, o + 0.3, y, y + 0.1, C.stone, { skip: 'b' });
  const at = (k, q, h) => { const [x, z] = eauWorld(s + Math.cos(k * Math.PI / 4) * q, o + Math.sin(k * Math.PI / 4) * q); return [x, y + h, z]; };
  for (let k = 0; k < 8; k++) for (const up of [1, -1]) { const t = [at(k, 0.02, 2.5), at(k, r, 2.02), at(k + 1, r, 2.02), at(k + 1, 0.02, 2.5)]; P.quad(...t, [0, up, 0], cols[k % cols.length]); }
}

/**
 * What stands on and before the walls. `B`, `frameWall`: js/landmark-buildings.js's builder; `baseY`: the complex's foot;
 * `ground`: the terrain's height; `poolY`: the pool's rim; `inPool(x, z)`; `collide(a, b, y0, y1)`. Returns { trim, summer }: Painters
 */
export function buildEauLaLa(B, { baseY, ground, poolY, inPool, collide, phone = false }) {
  const P = new Painter(), S = new Painter(), H = EAU_HOUSE, g = (s, o) => ground(...eauWorld(s, o)), Y = (h) => baseY + h;
  const wall = (mat, s0, o0, s1, o1, y0, y1, n, windows = false) => { const [ax, az] = eauWorld(s0, o0), [bx, bz] = eauWorld(s1, o1), w = [U[0] * n[0] + N[0] * n[1], U[1] * n[0] + N[1] * n[1]]; B.wall(mat, ax, az, bx, bz, y0, y0, y1, y1, w, 0, y0, windows); };
  const low = Math.min(...[H.s0, 12, 20, 28, H.s1].map((s) => g(s, H.front))), foot = low - 0.6;

  // --- The bath house: glass behind the posts, two floors, the terrace
  wall('glass', H.s0, H.glass, H.s1, H.glass, low - 1, Y(H.floors[1]) - 0.3, [0, 1], true);
  wall('glass', H.s1 - 0.25, H.glass, H.s1 - 0.25, H.back, low - 1, Y(H.floors[1]) - 0.3, [1, 0], true);
  wall('glass', H.s0 + 0.05, H.glass, H.s0 + 0.05, H.front - 0.7, low - 1, Y(H.floors[1]) - 0.3, [-1, 0], true);
  P.box(H.s0, H.s1, H.glass - 0.1, H.front - 0.1, Y(H.floors[0]) - 0.3, Y(H.floors[0]), C.brown);
  P.box(H.s0, H.s1, H.back, H.front - 0.1, Y(H.floors[1]) - 0.3, Y(H.floors[1]), C.deck);
  const [fa, fb] = [eauWorld(H.s0, H.glass), eauWorld(H.s1, H.glass)];
  collide(fa, fb, low - 1, Y(H.floors[1]) + 1); collide(fb, eauWorld(H.s1, H.back), low - 1, Y(H.floors[1]) + 1);
  const bays = 13, step = (H.s1 - H.s0 - 0.24) / bays;
  for (let i = 0; i <= bays; i++) { const s = H.s0 + 0.12 + i * step; P.box(s - 0.1, s + 0.1, H.front - 0.34, H.front, foot, Y(H.frame) - 0.3, C.post); }
  // the slatted screens, upright boards: before the first floor's balcony, round the terrace, closed at both ends
  const gap = phone ? 0.5 : 0.21, wide = phone ? 0.26 : 0.11, O = H.front + 0.04;
  const slats = (y0, y1, col, s0 = H.s0, s1 = H.s1) => { for (let s = s0; s + wide <= s1 + 0.01; s += gap) { const q = [[s, y0], [s + wide, y0], [s + wide, y1], [s, y1]].map(([a, y]) => { const [x, z] = eauWorld(a, O); return [x, Y(y), z]; }); P.quad(...q, [N[0], 0, N[1]], col); P.quad(...q.map(([x, y, z]) => [x - N[0] * 0.05, y, z - N[1] * 0.05]), [-N[0], 0, -N[1]], col); } };
  slats(3.75, 5.75, C.slatWarm, H.s0 + 2.1, H.s1 - 2.4); slats(8.2, 10.15, C.slat, H.s0 + 2.1, H.s1 - 2.4); slats(11.9, H.frame - 0.35, C.slat, H.s0 + 2.1, H.s1 - 2.4);
  slats(3.75, H.frame - 0.35, C.slat, H.s0, H.s0 + 2.05); slats(3.75, H.frame - 0.35, C.slat, H.s1 - 2.35);
  for (let o = -4.9; o < H.front; o += gap) P.box(H.s1, H.s1 + 0.05, o, o + wide, Y(3.75), Y(H.frame) - 0.35, C.slat);
  for (const y of [5.75, 10.15]) P.box(H.s0, H.s1, H.front - 0.05, H.front + 0.12, Y(y), Y(y) + 0.07, C.steel);
  // the frame of beams over the terrace
  P.box(H.s0, H.s1, H.front - 0.34, H.front + 0.06, Y(H.frame) - 0.35, Y(H.frame), C.beam); P.box(H.s1 - 0.3, H.s1, H.back, H.front, Y(H.frame) - 0.35, Y(H.frame), C.beam);
  for (let i = 0; i < 6; i++) { const s = H.s0 + 0.15 + (i * (H.s1 - H.s0 - 0.3)) / 6; P.box(s - 0.13, s + 0.13, H.back, H.front - 0.3, Y(H.frame) - 0.33, Y(H.frame) - 0.02, C.beam); }
  P.box(H.s0, H.s1, H.back, H.back + 0.3, Y(H.frame) - 0.35, Y(H.frame), C.beam);
  // on it: the log sauna under its gravel roof, its stove's pipe, the wood; the whirlpool; deck chairs
  const T = Y(H.floors[1]);
  P.box(7.6, 14.6, -6.3, -2.6, T, T + 2.25, C.log); P.box(7.1, 15.1, -6.7, -2.1, T + 2.25, T + 2.5, C.gravel);
  for (let y = T + 0.28; y < T + 2.2; y += 0.28) P.box(7.5, 14.7, -6.4, -2.55, y - 0.025, y + 0.025, C.post);
  P.box(8.6, 10.5, -2.56, -2.5, T + 1.25, T + 1.65, C.dark); P.box(12.6, 13.5, -2.56, -2.5, T, T + 2.0, C.post); P.box(10.0, 10.4, -4.6, -4.2, T + 2.5, T + 4.9, C.dark); P.box(15.1, 15.7, -6.2, -4.2, T, T + 1.3, C.log);
  const W = [21.6, -3.6], wy = T + 1.05, ring = Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * Math.PI * 2; return [W[0] + Math.cos(a) * 2.05, W[1] + Math.sin(a) * 2.05]; });
  B.cap('water', ring.map(([s, o]) => { const a = eauWorld(s, o); return a; }), wy - 0.08);
  ring.forEach(([s, o], i) => { const [s1, o1] = ring[(i + 1) % 8], a = eauWorld(s, o), b = eauWorld(s1, o1), m = eauWorld(...W), n = [(a[0] + b[0]) / 2 - m[0], 0, (a[1] + b[1]) / 2 - m[1]]; P.quad([a[0], T, a[1]], [b[0], T, b[1]], [b[0], wy, b[1]], [a[0], wy, a[1]], n, C.steel); const k = 1.1, ai = [a[0] + (m[0] - a[0]) * 0.09, a[1] + (m[1] - a[1]) * 0.09], bi = [b[0] + (m[0] - b[0]) * 0.09, b[1] + (m[1] - b[1]) * 0.09]; P.quad([a[0], wy, a[1]], [b[0], wy, b[1]], [bi[0], wy, bi[1]], [ai[0], wy, ai[1]], [0, k, 0], C.steel); });
  for (const s of [25.4, 27.4, 29.4, 31.4, 33.4]) lounger(S, s, -5.3, T, Math.PI, C.white); for (const s of [26.6, 28.8, 31, 33]) lounger(S, s, -2, T, 0, C.white);
  parasol(S, 24.4, -5.8, T, 1.1, [C.red, [0.75, 0.5, 0.05], C.blue]); parasol(S, 30.4, -5.9, T, 1.1, [C.red, [0.75, 0.5, 0.05], C.blue]);
  // where one swims out: a timber hood, the water under it
  P.box(17.3, 22, H.glass - 0.05, H.front + 0.15, poolY + 0.55, poolY + 1.1, C.post); wall('glass', 17.5, H.glass + 0.06, 21.8, H.glass + 0.06, poolY - 0.3, poolY + 0.55, [0, 1]);
  B.cap('water', [[17.5, H.glass], [21.8, H.glass], [21.8, H.front + 0.05], [17.5, H.front + 0.05]].map(([s, o]) => eauWorld(s, o)), poolY - 0.1);

  // --- The slide's court: larch walls open to the sky, the weathered ledges across them
  {
    const Q = EAU_COURT, w = Q.wall, y0 = Math.min(g(Q.s0, Q.o1), g(Q.s1, Q.o1), g(Q.s0, Q.o0), g(Q.s1, Q.o0)) - 1, y1 = Y(Q.top);
    for (const [a, b, c, d, n] of [[Q.s0, Q.o1, Q.s1, Q.o1, [0, 1]], [Q.s0 + w, Q.o1 - w, Q.s1, Q.o1 - w, [0, -1]], [Q.s0, Q.o0, Q.s1, Q.o0, [0, -1]], [Q.s0 + w, Q.o0 + w, Q.s1, Q.o0 + w, [0, 1]], [Q.s0, Q.o0, Q.s0, Q.o1, [-1, 0]], [Q.s0 + w, Q.o0 + w, Q.s0 + w, Q.o1 - w, [1, 0]]]) wall('larchOld', a, b, c, d, y0, y1, n);
    P.box(Q.s0, Q.s1, Q.o1 - w, Q.o1, y1, y1 + 0.06, C.rack); P.box(Q.s0, Q.s1, Q.o0, Q.o0 + w, y1, y1 + 0.06, C.rack); P.box(Q.s0, Q.s0 + w, Q.o0, Q.o1, y1, y1 + 0.06, C.rack);
    for (const h of [5.9, 8.3, 10.7, 13.1]) P.box(Q.s0, Q.s1, Q.o1, Q.o1 + 0.09, Y(h), Y(h) + 0.09, C.post);
    for (let s = Q.s0 - 0.05; s > Q.s0 - 0.1; s -= 1) for (let o = Q.o0 + 0.4; o < H.back; o += 0.4) P.box(s - 0.06, s, o, o + 0.16, Y(13.2), y1, C.slat);
    collide(eauWorld(Q.s0, Q.o1 - w / 2), eauWorld(Q.s1, Q.o1 - w / 2), y0, y1);
  }

  // --- The older halls' piers before the glass, and the seams of the metal over it
  for (const [s0, s1, o, h, back] of [[-3.9, 5.7, -1, 11.9], [-9, -3.9, 1.35, 10.95, -1], [-21.9, -9, 3.72, 10.2, 1.35]]) {
    const y1 = Y(h) + 0.35, yf = Y(h) - 3.3, n = Math.max(2, Math.round((s1 - s0) / 3.1)), d = (s1 - s0) / n;
    for (let i = 0; i <= n; i++) { const s = Math.min(s1 - 0.16, Math.max(s0 + 0.16, s0 + i * d)); P.box(s - 0.16, s + 0.16, o, o + 0.16, g(s, o + 0.3) - 0.5, yf, C.brown); if (i < n) P.box(s + 0.3, s + 0.62, o + 0.01, o + 0.03, g(s, o + 0.3) - 0.5, yf, C.concrete); }
    for (let y = yf - 1.08; y > g((s0 + s1) / 2, o) + 0.4; y -= 1.08) P.box(s0, s1, o, o + 0.1, y - 0.07, y + 0.07, C.brown);
    P.box(s0 - 0.12, s1 + 0.12, o, o + 0.22, yf - 0.05, y1, C.brown); for (let s = s0 + 0.4; s < s1; s += 0.62) P.box(s - 0.02, s + 0.02, o + 0.22, o + 0.25, yf - 0.05, y1, C.seam);
    if (back !== undefined) P.box(s1, s1 + 0.22, back, o + 0.22, yf - 0.05, y1, C.brown); // (round the corner)
  }

  // --- The panels in rows across the roofs
  const row = (s, h, o0 = -19.7, o1 = -9.2) => {
    const q = (a, b, y) => { const [x, z] = eauWorld(s + a, b); return [x, Y(h) + y, z]; };
    P.quad(q(0.65, o0, 0.3), q(0.65, o1, 0.3), q(-0.65, o1, 1.05), q(-0.65, o0, 1.05), [0, 1, 0], C.solar); P.quad(q(0.65, o0, 0.27), q(0.65, o1, 0.27), q(-0.65, o1, 1.02), q(-0.65, o0, 1.02), [0, -1, 0], C.rack);
    for (let o = o0 + 0.5; o <= o1; o += phone ? 5 : 2.4) P.box(s - 0.6, s - 0.54, o, o + 0.06, Y(h), Y(h) + 1.0, C.rack, { skip: 'b' });
  };
  for (const s of [-19.6, -17.3, -15, -12.7, -10.4]) row(s, 10.2, -20.2, -8); for (const s of [-8, -5.7]) row(s, 10.95); for (const s of [-2.8, -0.5, 1.8, 4.1]) row(s, 11.9); for (let s = 7.6; s < 28; s += 2.3) row(s, 13.2);

  // --- The bathing terrace: laid over the ground stripe by stripe, dark ones between the light that run on into the lawn
  const lay = (s0, s1, o0, o1, col, lift = 0.05) => {
    const n = Math.max(1, Math.ceil((o1 - o0) / 1.2));
    for (let i = 0; i < n; i++) {
      const a = o0 + ((o1 - o0) * i) / n, b = o0 + ((o1 - o0) * (i + 1)) / n, pts = [[s0, a], [s1, a], [s1, b], [s0, b]].map(([s, o]) => eauWorld(s, o));
      if (pts.every(([x, z]) => inPool(x, z))) continue;
      P.quad(...pts.map(([x, z]) => [x, ground(x, z) + lift, z]), [0, 1, 0], col);
    }
  };
  for (let s = 2.5; s < H.s1 - 0.3; s += 2.25) { const e = edge(s + 1); lay(s, Math.min(H.s1, s + 1.75), H.front - 1.4, e, C.stone); lay(s + 1.75, Math.min(H.s1, s + 2.25), H.front - 1.4, 18.3, C.stripe); }
  lay(2.5, H.s1, 18.3, 18.6, C.stone, 0.07);
  for (let s = -21.9; s < 2.4; s += 2.43) lay(s, s + 2.43, s < -9.1 ? 3.72 : s < 0 ? 1.35 : -0.9, 11.5, C.stone);
  // the children's basin beside the steps
  { const y = Math.max(g(1, 0), g(5, 0), g(3, 2.4)) + 0.35; P.box(0.9, 5.5, -0.95, 2.5, y - 1.4, y, C.concrete); P.box(1.3, 5.1, -0.6, 2.1, y, y + 0.02, [0.03, 0.33, 0.5]); for (const o of [-0.9, 2.45]) P.box(0.9, 5.5, o, o + 0.04, y + 0.85, y + 0.9, C.steel); for (const s of [0.95, 3.2, 5.4]) P.box(s, s + 0.04, 2.45, 2.49, y, y + 0.88, C.steel); }

  // --- Summer: the loungers in blue, the parasols over the tables
  const chairs = [[7.4, 1.3, 0], [9.9, 1.3, 0], [12.2, 1.3, 0], [14.2, 1.3, 0], [3.4, 4.6, 0], [5.2, 5, 0], [3.4, 8, -1.2], [3.2, 10.2, -1.2], [5.6, 15, 3.1], [8.4, 15.1, 3.1], [11, 15, 3.1], [13.8, 15.1, 3.1], [14.6, 15.1, 3.1], [18.3, 14.7, 3.1], [19.1, 14.7, 3.1], [23.6, 13.2, 3.1], [24.4, 13.2, 3.1], [33.6, 1.5, 1.4], [33.8, 3.2, 1.4], [34, 9.4, 1.4], [33.6, 11, 1.4], [-12, 5.2, 0], [-8, 3, 0], [-5.4, 3, 0]];
  for (const [s, o, t] of chairs) lounger(S, s, o, g(s, o) + 0.05, t, C.blue);
  for (const [s, o] of [[4.3, 4.2], [8.6, 0.7], [13.2, 0.7], [12.4, 15.6], [20, 15.2]]) parasol(S, s, o, g(s, o), 0.95, [C.white, C.blue]);
  for (const [s, o] of [[-16.5, 7.6], [-12.4, 8.2], [-16, 10.4]]) { parasol(S, s, o, g(s, o), 1.5, [C.white]); const y = g(s, o) + 0.05; S.box(s - 0.5, s + 0.5, o - 0.5, o + 0.5, y + 0.68, y + 0.72, C.rack); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { S.box(s + a * 0.95 - 0.22, s + a * 0.95 + 0.22, o + b * 0.95 - 0.22, o + b * 0.95 + 0.22, y + 0.4, y + 0.45, C.rack); S.box(s + a * 1.15 - (b ? 0.22 : 0.02), s + a * 1.15 + (b ? 0.22 : 0.02), o + b * 1.15 - (a ? 0.22 : 0.02), o + b * 1.15 + (a ? 0.22 : 0.02), y + 0.45, y + 0.85, C.rack); } }
  return { trim: P, summer: S };
}
