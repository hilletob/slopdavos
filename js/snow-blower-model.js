import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BLOWER } from './missions-data-work.js';
import { atlasCanvas, canvasTexture, decalMaterial } from './building-kit.js';

// js/snow-blower-model.js
// The works department's rotary snow blower, after two photographs of the one Davos has: a Rolba R500 by Zaugg. A tall red cab in
// front with a door of glass down to the hip, the long red hood behind it, falling away to the back, with the black sweep on its
// flank; the anthracite body under both with its angular mudguards; four wheels in snow chains. In front the milling head: the open
// drum between two red discs, the pointed marker plates over them, and behind it the grey steel chute, as tall as the lorries it fills.
// The frame: x to the machine's left, y up, z ahead, the origin on the ground, the wheels' middle 0.42 m behind it (it steers with
// all four). Painted by vertex colours: a mesh each for the paint, the glass, the lamps and the writing, and the parts that turn.

const RED = 0xba1a20, DARK_RED = 0x96141a, ANTHRACITE = 0x363b42, BLACK = 0x141518, STEEL = 0x7e8386, ZINC = 0x9aa09f, GREY = 0x9c9ea0, RUBBER = 0x191a1b, CHAIN = 0x8b8a84, MARKER = 0xa9bcae, BRASS = 0x9b7a48;
export const BLOWER_FRONT = 0.75, BLOWER_REAR = -1.6; // the axles
const R = 0.58; // the wheels
/** The chute's mouth, from the machine's origin: its height, how far out to the throwing side, behind the head's middle */
export const CHUTE = { y: 3.72, out: 0.62, back: 0.72, collar: 2.02 };

const box = (w, h, l, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, l).translate(x, y, z);
/** A cylinder along `axis`, its middle at (x, y, z) */
const cyl = (r, len, axis, x, y, z, seg = 14, r2 = r, open = false) => {
  const g = new THREE.CylinderGeometry(r2, r, len, seg, 1, open);
  if (axis === 'x') g.rotateZ(-Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
  return g.translate(x, y, z);
};
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
/** A round bar from a to b */
const bar = (a, b, r, seg = 6) => {
  _a.set(...a); _b.set(...b);
  const g = new THREE.CylinderGeometry(r, r, _a.distanceTo(_b), seg);
  g.applyQuaternion(_q.setFromUnitVectors(UP, _b.clone().sub(_a).normalize()));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
};
/** A plate standing along the machine: its outline [[z, y], …] with holes, `t` thick from x outwards (side: +1 left, -1 right) */
function sidePlate(pts, x, t, side, holes = [], bevel = 0) {
  const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([z, y]) => new THREE.Vector2(z, y))));
  const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, steps: 1 });
  // (the shape's x is the machine's z: a proper turn about y, the extrusion to -x)
  g.rotateY(-Math.PI / 2);
  return g.translate(side > 0 ? x + t : -x, 0, 0);
}
/** A polygon's corners rounded by r */
function rounded(pts, r, n = 4) {
  const out = [];
  pts.forEach((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length], k = Array.isArray(r) ? r[i] : r;
    if (!k) { out.push(p); return; }
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), ka = Math.min(k, la / 2) / la, kb = Math.min(k, lb / 2) / lb;
    const A = [p[0] + (a[0] - p[0]) * ka, p[1] + (a[1] - p[1]) * ka], B = [p[0] + (b[0] - p[0]) * kb, p[1] + (b[1] - p[1]) * kb];
    for (let j = 0; j <= n; j++) { const t = j / n, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1]]); }
  });
  return out;
}
/** A skin through sections [{ z, ring: [[x, y], …] }], closed at both ends */
function loft(sections) {
  const n = sections[0].ring.length, pos = [], idx = [];
  for (const s of sections) for (const [x, y] of s.ring) pos.push(x, y, s.z);
  for (let k = 1; k < sections.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = (k - 1) * n, b = k * n; idx.push(a + i, b + i, b + j, a + i, b + j, a + j); }
  for (const [k, flip] of [[0, 1], [sections.length - 1, 0]]) for (let i = 1; i < n - 1; i++) { const a = k * n; idx.push(a, a + (flip ? i : i + 1), a + (flip ? i + 1 : i)); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** Geometries painted by colour, merged into one; `smooth` keeps the normals a round body has */
function paint() {
  const list = [], c = new THREE.Color();
  return {
    add(colour, ...geos) {
      c.set(colour);
      for (let g of geos) {
        if (g.index) g = g.toNonIndexed();
        g.deleteAttribute('uv');
        if (!g.attributes.normal) g.computeVertexNormals();
        const n = g.attributes.position.count, a = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
        g.setAttribute('color', new THREE.BufferAttribute(a, 3));
        list.push(g);
      }
      return this;
    },
    mesh(material) {
      const m = new THREE.Mesh(mergeGeometries(list), material);
      for (const g of list) g.dispose();
      m.castShadow = m.receiveShadow = true;
      return m;
    }
  };
}

/** A wheel in its chains: the tyre with its shoulders, the grey rim set in, the dark hub with its nuts; the outside to +x */
function wheelGeometry() {
  const P = paint(), W = 0.2, N = 28;
  const tyre = new THREE.LatheGeometry([[0.33, -W], [0.5, -W], [R - 0.05, -W + 0.03], [R - 0.012, -W + 0.09], [R - 0.012, W - 0.09], [R - 0.05, W - 0.03], [0.5, W], [0.33, W]].map(([r, y]) => new THREE.Vector2(r, y)), N).rotateZ(-Math.PI / 2);
  P.add(RUBBER, tyre);
  const rim = new THREE.LatheGeometry([[0.345, W], [0.33, W + 0.012], [0.3, W - 0.03], [0.26, W - 0.1], [0.2, W - 0.09], [0.0, W - 0.08]].map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 24).rotateZ(-Math.PI / 2);
  P.add(GREY, rim, cyl(0.33, 0.02, 'x', -W + 0.02, 0, 0, 20));
  P.add(0x26282b, cyl(0.13, 0.13, 'x', W - 0.04, 0, 0, 14, 0.11));
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; P.add(ZINC, cyl(0.018, 0.05, 'x', W - 0.06, Math.sin(a) * 0.19, Math.cos(a) * 0.19, 6)); }
  // (the chains: a net of lozenges over the tread, drawn down the sides to a ring)
  const K = 9, at = (r, x, k) => { const a = (k / K) * Math.PI * 2; return [x, Math.sin(a) * r, Math.cos(a) * r]; }, chain = [];
  for (let k = 0; k < K; k++) {
    for (const s of [-1, 1]) {
      chain.push(bar(at(R + 0.012, 0, k), at(R + 0.008, s * 0.12, k + 0.5), 0.014, 4), bar(at(R + 0.012, 0, k + 1), at(R + 0.008, s * 0.12, k + 0.5), 0.014, 4));
      chain.push(bar(at(R + 0.008, s * 0.12, k + 0.5), at(0.5, s * (W + 0.012), k + 0.5), 0.014, 4));
      chain.push(bar(at(0.5, s * (W + 0.012), k + 0.5), at(0.42, s * (W + 0.014), k), 0.012, 4), bar(at(0.5, s * (W + 0.012), k + 0.5), at(0.42, s * (W + 0.014), k + 1), 0.012, 4));
    }
  }
  P.add(CHAIN, ...chain);
  return P;
}

// --- The writing: one atlas; the cells [x, y, w, h] px --------------------------------------------------------------------------
const CELLS = { name: [0, 0, 512, 72], door: [0, 72, 512, 176], number: [0, 256, 96, 64], model: [96, 256, 256, 72], post: [352, 256, 160, 56], plate: [0, 336, 256, 72], limit: [256, 336, 96, 96], triangle: [352, 320, 128, 128], warn: [0, 416, 96, 96], signs: [104, 440, 64, 72], rolba: [176, 440, 160, 60] };
function atlas() {
  const { canvas, g, cell } = atlasCanvas(512, CELLS), F = '"Helvetica Neue", Arial, sans-serif';
  const text = (s, x, y, px, colour, weight = 800, align = 'left') => { g.font = `${weight} ${px}px ${F}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = colour; g.fillText(s, x, y); };
  cell('name', () => { text('zaugg', 8, 36, 58, '#f2f2ee', 900); const w = g.measureText('zaugg').width; text('+', 10 + w, 40, 34, '#e0303a', 900); text('swiss', 34 + w, 36, 58, '#e0303a', 900); });
  cell('door', () => {
    // (the parish's arms: a yellow cross on blue)
    g.fillStyle = '#1f3f94'; g.fillRect(16, 18, 84, 100); g.fillStyle = '#f3c21c'; g.fillRect(50, 18, 16, 100); g.fillRect(16, 58, 84, 16);
    text('GEMEINDE', 124, 30, 26, '#f4f4f0', 500); text('DAVOS', 122, 72, 60, '#f4f4f0', 500); text('WERKBETRIEB', 124, 116, 26, '#f4f4f0', 500);
  });
  cell('number', () => text('26', 48, 32, 54, '#1b1b1d', 700, 'center'));
  cell('model', () => text('R500', 6, 38, 76, '#d0242c', 900));
  cell('post', () => text('R500', 6, 29, 54, '#33070a', 900));
  cell('plate', (w, h) => { g.fillStyle = '#4f9fd6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1b2c3a'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4); text('GR · 4126', w / 2, h / 2 + 3, 46, '#111', 700, 'center'); });
  cell('limit', () => { g.fillStyle = '#f6f6f3'; g.beginPath(); g.arc(48, 48, 46, 0, 7); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 3; g.stroke(); text('40', 48, 51, 50, '#111', 700, 'center'); });
  const tri = (cx, y0, y1, half, colour) => { g.fillStyle = colour; g.beginPath(); g.moveTo(cx, y0); g.lineTo(cx + half, y1); g.lineTo(cx - half, y1); g.closePath(); g.fill(); };
  cell('triangle', () => { tri(64, 6, 118, 62, '#8e1218'); tri(64, 30, 104, 40, '#f4502e'); });
  cell('warn', () => { tri(48, 4, 88, 46, '#151515'); tri(48, 17, 80, 34, '#f2b81d'); g.fillStyle = '#151515'; g.fillRect(44, 38, 8, 22); g.fillRect(44, 65, 8, 8); });
  cell('signs', () => { for (const y of [18, 54]) { g.fillStyle = '#f2f2ee'; g.beginPath(); g.arc(32, y, 17, 0, 7); g.fill(); g.fillStyle = '#1d5fa8'; g.beginPath(); g.arc(32, y, 14, 0, 7); g.fill(); } });
  cell('rolba', () => text('rolba', 4, 30, 50, '#26090b', 700));
  return canvas;
}
function decals() {
  const pos = [], uvs = [], nor = [], { atlas: S = 512 } = {};
  /** A cell on a rectangle round `at`, `right` and `up` its half axes */
  const put = (key, at, right, up) => {
    const [x, y, w, h] = CELLS[key], u0 = (x + 1) / S, u1 = (x + w - 1) / S, v1 = 1 - (y + 1) / S, v0 = 1 - (y + h - 1) / S;
    const c = (a, b) => at.map((q, i) => q + right[i] * a + up[i] * b), n = new THREE.Vector3(...right).cross(new THREE.Vector3(...up)).normalize();
    for (const [a, b, u, v] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, -1, u0, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) { pos.push(...c(a, b)); uvs.push(u, v); nor.push(n.x, n.y, n.z); }
  };
  /** The same on a flank: `w` × `h` m, its middle at (z, y) */
  const flank = (key, side, x, y, z, w, h) => put(key, [side * x, y, z], [0, 0, -side * w / 2], [0, h / 2, 0]);
  return {
    put, flank,
    mesh() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      return new THREE.Mesh(g, decalMaterial(canvasTexture(atlas()), { roughness: 0.5 }));
    }
  };
}

/** One ribbon of the drum: a band along a helix about the x axis, x0 to x1 */
function ribbon(x0, x1, r0, r1, turns, hand) {
  const N = 44, pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, a = hand * turns * Math.PI * 2 * t, x = x0 + (x1 - x0) * t;
    pos.push(x, Math.sin(a) * r0, Math.cos(a) * r0, x, Math.sin(a) * r1, Math.cos(a) * r1);
    if (i) { const k = (i - 1) * 2; idx.push(k, k + 1, k + 3, k, k + 3, k + 2, k, k + 3, k + 1, k, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return g;
}

export function buildSnowBlower() {
  const group = new THREE.Group(); group.name = 'SnowBlower';
  const AH = BLOWER.ahead, HW = BLOWER.workHalf, P = paint(), L = paint(), D = decals();
  const panes = [];

  // --- the anthracite body: the frame, the flanks cut out over the wheels, the mudguards ---
  P.add(BLACK, box(1.3, 0.4, 4.0, 0, 0.66, -0.55), box(1.9, 0.3, 1.1, 0, 0.95, -0.42));
  for (const z of [BLOWER_FRONT, BLOWER_REAR]) P.add(BLACK, cyl(0.09, 1.7, 'x', 0, R, z, 10), cyl(0.2, 0.36, 'x', 0, R, z, 12));
  const arch = (c) => [[c + 0.78, 0.62], [c + 0.5, 1.24], [c - 0.5, 1.24], [c - 0.78, 0.62]];
  const [f0, f1, f2, f3] = arch(BLOWER_FRONT), [r0, r1, r2, r3] = arch(BLOWER_REAR);
  const flankLine = [[1.3, 1.46], [1.3, 1.24], f1, f2, f3, [-0.05, 0.5], [-0.78, 0.5], r0, r1, r2, r3, [-2.42, 0.62], [-2.82, 0.72], [-2.86, 1.44]];
  for (const s of [1, -1]) {
    P.add(ANTHRACITE, sidePlate(flankLine, 0.98, 0.12, s));
    for (const [a, b, c, d] of [[f0, f1, f2, f3], [r0, r1, r2, r3]]) for (const [p, q] of [[a, b], [b, c], [c, d]]) {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]), g = box(0.34, 0.045, l + 0.03, 0, 0, 0); // (the guard stands out over the tyre)
      g.rotateX(-Math.atan2(q[1] - p[1], q[0] - p[0])).translate(s * 1.05, (p[1] + q[1]) / 2 + 0.02, (p[0] + q[0]) / 2);
      if (!(p === a && a === f0)) P.add(ANTHRACITE, g);
    }
    // (the locker between the wheels with its latch, the step under the door)
    P.add(0x2c3036, box(0.03, 0.5, 0.56, s * 1.11, 1.0, -0.34), box(0.03, 0.34, 0.5, s * 1.1, 0.72, -0.62));
    P.add(BLACK, box(0.03, 0.12, 0.13, s * 1.13, 1.14, -0.32), box(0.03, 0.34, 0.035, s * 1.115, 1.02, -0.74), box(0.03, 0.13, 0.05, s * 1.115, 1.12, -0.86));
    P.add(ZINC, box(0.16, 0.03, 0.3, s * 1.02, 0.98, 0.02), box(0.16, 0.03, 0.34, s * 1.02, 0.56, -0.2));
  }
  P.add(ANTHRACITE, box(2.0, 0.1, 4.05, 0, 1.4, -0.78), box(2.0, 0.72, 0.08, 0, 1.08, -2.82), box(2.0, 0.24, 0.1, 0, 1.36, 1.26));

  // --- the hood: rounded shoulders, a little crown, falling away to the back ---
  const hoodRing = (w, top) => { const k = 0.3, r = [[-w, 1.42], [-w, top - k]]; for (let i = 1; i <= 4; i++) { const a = (i / 4) * Math.PI / 2; r.push([-w + k - Math.cos(a) * k, top - k + Math.sin(a) * k]); } r.push([0, top + 0.05]); return [...r, ...r.slice(0, -1).reverse().map(([x, y]) => [-x, y])]; };
  const hood = [[-2.96, 1.05, 2.12], [-2.9, 1.08, 2.18], [-2.55, 1.1, 2.33], [-2.0, 1.12, 2.45], [-1.3, 1.12, 2.54], [-0.42, 1.12, 2.56], [-0.37, 1.09, 2.53]].map(([z, w, top]) => ({ z, ring: hoodRing(w, top) }));
  const hoodSkin = loft(hood); hoodSkin.computeVertexNormals();
  P.add(RED, hoodSkin);
  P.add(DARK_RED, box(1.3, 0.02, 0.9, 0, 2.61, -0.95)); // (the mat on the lid)
  P.add(0x4a4d50, box(1.1, 0.012, 0.8, 0, 2.625, -0.95));
  P.add(BRASS, cyl(0.055, 0.75, 'x', 0.45, 2.68, -0.52, 10), bar([0.78, 2.5, -0.95], [0.78, 2.72, -0.98], 0.07, 12), bar([0.78, 2.7, -0.97], [0.78, 2.84, -1.12], 0.075, 12)); // the exhaust
  for (const s of [1, -1]) {
    // (the black sweep, from the sill up to the back; the grille in it)
    const sweep = []; for (let i = 0; i <= 14; i++) { const t = i / 14; sweep.push([-1.0 - 1.9 * t, 1.46 + 0.36 * t * t + 0.06 * t]); } for (let i = 14; i >= 0; i--) { const t = i / 14; sweep.push([-1.25 - 1.65 * t, 1.44 + 0.12 * t * t]); }
    P.add(BLACK, sidePlate(sweep, 1.085, 0.043, s));
    P.add(BLACK, sidePlate([[-1.75, 1.43], [-1.75, 1.45], [-2.9, 1.53], [-2.9, 1.43]], 1.085, 0.04, s));
    P.add(0x54585b, box(0.02, 0.42, 0.26, s * 1.118, 1.72, -2.62)); for (let i = 0; i < 6; i++) P.add(BLACK, box(0.03, 0.02, 0.26, s * 1.118, 1.55 + i * 0.068, -2.62));
    P.add(BLACK, box(0.03, 0.05, 0.16, s * 1.125, 1.86, -1.35)); L.add(0xff5a4a, box(0.03, 0.022, 0.12, s * 1.135, 1.86, -1.35));
  }
  // the back: the red frame with the radiator's slats, the lamps, the hitch
  P.add(BLACK, box(1.66, 0.62, 0.05, 0, 1.76, -2.965), box(1.5, 0.52, 0.05, 0, 1.12, -2.86));
  for (let i = 0; i < 8; i++) P.add(0x2f3236, box(1.6, 0.025, 0.04, 0, 1.5 + i * 0.075, -2.995), box(1.46, 0.02, 0.04, 0, 0.9 + i * 0.062, -2.89));
  for (const x of [0.62, -0.62]) { P.add(BLACK, cyl(0.085, 0.1, 'z', x, 2.17, -3.03, 12)); L.add(0xfff2cf, cyl(0.066, 0.02, 'z', x, 2.17, -3.085, 12)); }
  for (const s of [1, -1]) { P.add(ZINC, box(0.22, 0.28, 0.04, s * 0.9, 0.96, -2.87)); L.add(0xff2a1c, box(0.17, 0.23, 0.04, s * 0.9, 0.96, -2.89)); }
  P.add(ZINC, box(1.2, 0.16, 0.12, 0, 0.62, -2.9), box(0.5, 0.05, 0.26, 0.5, 0.6, -3.02)); P.add(BLACK, box(0.18, 0.2, 0.22, 0, 0.62, -3.0));

  // --- the cab: the sides with their glass, the windscreen leaning back, the back window over the hood, the roof ---
  const X = 0.98, T = 0.09;
  const side = rounded([[1.27, 1.46], [1.24, 1.75], [0.78, 3.3], [-0.38, 3.3], [-0.38, 1.56], [-0.24, 1.46]], [0, 0, 0.1, 0.04, 0.12, 0.06]);
  const pane = rounded([[1.02, 2.12], [0.7, 3.17], [-0.12, 3.17], [-0.12, 2.36]], [0.05, 0.1, 0.12, 0.12]), low = rounded([[1.06, 1.6], [1.03, 1.88], [-0.06, 2.12], [-0.06, 1.78], [0.12, 1.6]], [0.04, 0.05, 0.08, 0.12, 0.12]);
  for (const s of [1, -1]) {
    P.add(RED, sidePlate(side, X, T, s, [pane]));
    P.add(BLACK, sidePlate(pane, X + 0.02, 0.05, s, [rounded([[0.95, 2.2], [0.67, 3.11], [-0.07, 3.11], [-0.07, 2.42]], [0.04, 0.08, 0.09, 0.09])]), sidePlate(low, X + T - 0.01, 0.018, s));
    panes.push(sidePlate([[0.95, 2.2], [0.67, 3.11], [-0.07, 3.11], [-0.07, 2.42]], X + 0.04, 0.012, s));
    // (the door: its seam, the handle, the hinges, the rail behind it, the mirror)
    P.add(BLACK, box(0.012, 1.6, 0.014, s * 1.074, 2.38, -0.155), box(0.05, 0.14, 0.24, s * 1.08, 2.17, 0.06), bar([s * 1.13, 1.66, -0.24], [s * 1.13, 2.95, -0.24], 0.022), bar([s * 1.06, 2.95, -0.24], [s * 1.13, 2.95, -0.24], 0.02), bar([s * 1.06, 1.66, -0.24], [s * 1.13, 1.66, -0.24], 0.02));
    P.add(BLACK, box(0.04, 0.12, 0.05, s * 1.08, 1.72, 1.13), box(0.04, 0.12, 0.05, s * 1.08, 2.12, 1.06));
    P.add(BLACK, bar([s * 1.0, 3.12, 0.82], [s * 1.26, 3.05, 1.0], 0.02), box(0.2, 0.36, 0.09, s * 1.27, 2.88, 1.0)); P.add(ZINC, box(0.16, 0.3, 0.01, s * 1.27, 2.88, 0.952));
    L.add(0xff9a2a, box(0.03, 0.1, 0.05, s * 1.075, 1.98, 1.16));
    // (the front posts, and the headlamps low in the front)
    P.add(RED, bar([s * 0.98, 1.5, 1.24], [s * 0.98, 3.3, 0.76], 0.055, 8));
    P.add(BLACK, box(0.3, 0.17, 0.06, s * 0.68, 1.64, 1.27)); L.add(0xfff2cf, cyl(0.06, 0.03, 'z', s * 0.75, 1.64, 1.31, 12), cyl(0.05, 0.03, 'z', s * 0.61, 1.64, 1.31, 12));
  }
  P.add(RED, box(1.96, 0.34, 0.07, 0, 1.63, 1.235), box(1.96, 0.9, 0.06, 0, 2.02, -0.36));
  P.add(BLACK, box(1.9, 0.07, 0.05, 0, 1.83, 1.2), box(1.94, 0.08, 1.6, 0, 1.47, 0.42)); // (the floor)
  const tilt = Math.atan2(0.46, 1.42); // the windscreen's lean
  panes.push(box(1.88, 1.46, 0.02).rotateX(-tilt).translate(0, 2.54, 1.0), box(1.72, 0.66, 0.02, 0, 2.86, -0.365));
  for (const [w, h, x, y] of [[0.1, 0.8, 0.93, 2.88], [0.1, 0.8, -0.93, 2.88], [1.96, 0.1, 0, 3.24], [1.96, 0.08, 0, 2.5]]) P.add(RED, box(w, h, 0.07, x, y, -0.36));
  P.add(BLACK, bar([0.3, 1.86, 1.23], [0.05, 2.75, 0.955], 0.014, 5)); // the wiper
  const roofPts = [[-1.07, 3.29], [-1.07, 3.36], [-0.9, 3.45], [0, 3.49], [0.9, 3.45], [1.07, 3.36], [1.07, 3.29]].reverse();
  const roof = loft([-0.44, -0.38, 0.78, 0.94].map((z, i) => ({ z, ring: roofPts.map(([x, y]) => [x * [0.97, 1, 1, 0.95][i], 3.29 + (y - 3.29) * [0.5, 1, 1, 0.55][i]]) })).reverse()); roof.computeVertexNormals();
  P.add(RED, roof);
  for (const [x, z] of [[0.78, 0.62], [-0.78, -0.15]]) { P.add(ZINC, cyl(0.11, 0.05, 'y', x, 3.47, z, 14)); L.add(0xff8a12, cyl(0.095, 0.12, 'y', x, 3.55, z, 14, 0.085)); }
  for (const x of [0.62, -0.62]) { P.add(BLACK, box(0.26, 0.12, 0.1, x, 3.4, 0.96)); L.add(0xfff2cf, box(0.21, 0.08, 0.02, x, 3.4, 1.015)); }
  P.add(BLACK, bar([0.4, 3.47, -0.2], [0.46, 3.85, -0.32], 0.008, 4));
  // (inside: the seat, the column and the wheel)
  P.add(BLACK, box(0.52, 0.12, 0.48, 0, 1.96, 0.02), box(0.5, 0.62, 0.12, 0, 2.28, -0.2), box(0.36, 0.42, 0.34, 0, 1.7, 0.02), bar([0, 1.6, 0.84], [0, 2.3, 0.68], 0.04), box(1.7, 0.26, 0.22, 0, 1.72, 1.02));
  P.add(BLACK, new THREE.TorusGeometry(0.18, 0.02, 6, 20).rotateX(Math.PI / 2 - 0.35).translate(0, 2.32, 0.67));

  // --- the head: the housing behind the drum, its side rings, the marker plates, the frames, the chute's foot ---
  const HY = 0.62, DR = 0.54; // the drum's axle, the discs
  const shell = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.42 + (0.86 * i) / 8); shell.push([AH + Math.cos(a) * (DR + 0.05), HY + Math.sin(a) * (DR + 0.05)]); }
  const back = [...shell, ...shell.map(([z, y]) => [z + (z - AH) * 0.1, y + (y - HY) * 0.1]).reverse()];
  P.add(DARK_RED, new THREE.ExtrudeGeometry(new THREE.Shape(back.map(([z, y]) => new THREE.Vector2(z, y))), { depth: HW * 2 - 0.1, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(HW - 0.05, 0, 0));
  P.add(BLACK, box(HW * 2 - 0.1, 0.05, 0.3, 0, 0.06, AH - 0.32)); // the cutting edge
  P.add(ZINC, box(HW * 2 - 0.1, 0.04, 0.34, 0, HY + DR + 0.08, AH - 0.08)); // the deck
  for (const s of [1, -1]) {
    const x = s * (HW - 0.03);
    P.add(DARK_RED, sidePlate(rounded([[AH - 0.1, 0.12], [AH - 0.62, 0.12], [AH - 0.62, 1.0], [AH - 0.3, 1.2], [AH - 0.05, 1.2]], 0.05), HW - 0.09, 0.05, s));
    P.add(RED, new THREE.TorusGeometry(DR - 0.03, 0.045, 6, 32).rotateY(Math.PI / 2).translate(x, HY, AH)); // (the disc's rim, bright at its edge)
    P.add(ZINC, new THREE.TorusGeometry(DR + 0.012, 0.014, 5, 32).rotateY(Math.PI / 2).translate(x + s * 0.02, HY, AH));
    P.add(BLACK, box(0.1, 0.16, 0.3, x, 0.1, AH - 0.5)); // the skid
    // (the plate over the disc and the marker blade, out ahead and up)
    P.add(ZINC, sidePlate([[AH + 0.32, 1.1], [AH + 0.36, 1.62], [AH - 0.08, 1.3], [AH - 0.22, 1.12]], HW - 0.06, 0.03, s));
    P.add(MARKER, sidePlate([[AH + 0.38, 1.5], [AH + 0.6, 2.5], [AH + 0.55, 2.52], [AH - 0.22, 1.24], [AH - 0.12, 1.2]], HW - 0.03, 0.025, s, [[[AH + 0.3, 1.62], [AH + 0.44, 2.12], [AH + 0.08, 1.52]]]));
    P.add(RED, sidePlate(rounded([[AH - 0.3, 1.1], [AH - 0.42, 1.95], [AH - 0.62, 1.95], [AH - 0.76, 1.1]], 0.05), 0.5, 0.05, s, [rounded([[AH - 0.42, 1.25], [AH - 0.48, 1.5], [AH - 0.6, 1.5], [AH - 0.64, 1.25]], 0.03), rounded([[AH - 0.48, 1.6], [AH - 0.51, 1.84], [AH - 0.58, 1.84], [AH - 0.6, 1.6]], 0.02)]));
    P.add(BLACK, bar([s * 0.45, 0.62, AH - 0.7], [s * 0.45, 0.62, 1.2], 0.07, 8), bar([s * 0.36, 1.2, AH - 0.62], [s * 0.36, 1.2, 1.2], 0.05, 8));
    P.add(BLACK, box(0.12, 0.08, 0.08, s * 1.05, 1.3, AH - 0.16), box(0.07, 0.34, 0.1, s * 0.86, 1.5, AH - 0.2)); L.add(0xff2a1c, box(0.05, 0.05, 0.02, s * 1.05, 1.31, AH - 0.21));
  }
  const CZ = AH - CHUTE.back;
  P.add(DARK_RED, cyl(0.52, 0.42, 'z', 0, 0.68, AH - 0.72, 22)); // the fan's housing
  P.add(STEEL, cyl(0.33, CHUTE.collar - 0.75, 'y', 0, 0.75 + (CHUTE.collar - 0.75) / 2, CZ, 20, 0.29), cyl(0.35, 0.05, 'y', 0, CHUTE.collar - 0.04, CZ, 20));
  for (const [y, z] of [[1.5, -0.3], [1.0, -0.33]]) P.add(BLACK, bar([0.27, y, CZ + z * 0.6], [0.3, y + 0.55, CZ + z * 0.7], 0.018, 5));

  // the drum: two ribbons wound against each other between the discs' hubs
  const auger = new THREE.Group(), A = paint(); auger.position.set(0, HY, AH);
  A.add(DARK_RED, ribbon(-(HW - 0.1), -0.14, 0.3, 0.5, 1.4, 1), ribbon(HW - 0.1, 0.14, 0.3, 0.5, 1.4, 1), ribbon(-(HW - 0.1), -0.14, 0.3, 0.5, 1.4, 1).rotateX(Math.PI), ribbon(HW - 0.1, 0.14, 0.3, 0.5, 1.4, 1).rotateX(Math.PI));
  A.add(ZINC, cyl(0.1, HW * 2 - 0.12, 'x', 0, 0, 0, 12));
  for (const s of [1, -1]) {
    A.add(RED, new THREE.LatheGeometry([[0.48, 0], [0.42, -0.16], [0.18, -0.2], [0.0, -0.2]].map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 26).rotateZ(-Math.PI / 2).translate(HW - 0.03, 0, 0).applyMatrix4(new THREE.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI)));
    A.add(ZINC, cyl(0.17, 0.05, 'x', s * (HW - 0.18), 0, 0, 18)); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; A.add(0x6d7072, cyl(0.016, 0.07, 'x', s * (HW - 0.17), Math.sin(a) * 0.12, Math.cos(a) * 0.12, 6)); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; A.add(DARK_RED, bar([s * (0.3 + (i % 3) * 0.36), 0, 0], [s * (0.3 + (i % 3) * 0.36), Math.sin(a) * 0.42, Math.cos(a) * 0.42], 0.022, 5)); }
  }
  // the fan behind it
  const impeller = new THREE.Group(), I = paint(); impeller.position.set(0, 0.68, AH - 0.5);
  I.add(ZINC, cyl(0.12, 0.1, 'z', 0, 0, 0, 10)); for (let i = 0; i < 5; i++) I.add(STEEL, box(0.07, 0.42, 0.1, 0, 0.24, 0).rotateZ((i * Math.PI * 2) / 5));

  // the chute over its collar: the straight tube, the flange, the bent square mouth with its flap and the ram that moves it
  const chute = new THREE.Group(), C = paint(); chute.position.set(0, CHUTE.collar, CZ);
  C.add(STEEL, cyl(0.29, 0.84, 'y', 0, 0.42, 0, 20, 0.27), cyl(0.34, 0.05, 'y', 0, 0.02, 0, 20), cyl(0.33, 0.05, 'y', 0, 0.84, 0, 20));
  const bend = []; for (let i = 0; i <= 6; i++) { const a = (i / 6) * 1.12, r = 1.05; bend.push({ x: r - Math.cos(a) * r, y: 0.86 + Math.sin(a) * r, a, w: 0.26 - i * 0.004, h: 0.26 - i * 0.006 }); }
  const ring = ({ x, y, a, w, h }, k = 1) => { const q = []; for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2, e = (v) => Math.sign(v) * Math.abs(v) ** 0.55, u = e(Math.cos(t)) * h * k, v = e(Math.sin(t)) * w * k; q.push([x + Math.cos(a) * u, y - Math.sin(a) * u, v]); } return q; };
  const tube = []; bend.forEach((b) => tube.push(ring(b)));
  { const pos = [], idx = []; for (const r of tube) for (const p of r) pos.push(...p); for (let k = 1; k < tube.length; k++) for (let i = 0; i < 12; i++) { const j = (i + 1) % 12, a = (k - 1) * 12, b = k * 12; idx.push(a + i, a + j, b + j, a + i, b + j, b + i, a + i, b + j, a + j, a + i, b + i, b + j); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); C.add(STEEL, g); }
  const e = bend[6], out = (f, u, v = 0) => [e.x + Math.sin(e.a) * f + Math.cos(e.a) * u, e.y + Math.cos(e.a) * f - Math.sin(e.a) * u, v];
  const flap = (f0, f1, u, w, t) => box(f1 - f0, t, w).rotateZ(Math.PI / 2 - e.a).translate(...out((f0 + f1) / 2, u));
  C.add(ZINC, flap(-0.04, 0.42, -0.25, 0.52, 0.03)); for (const v of [0.255, -0.255]) C.add(ZINC, box(0.4, 0.2, 0.025).rotateZ(Math.PI / 2 - e.a).translate(...out(0.16, -0.16, v)));
  C.add(ZINC, bar(out(0.02, -0.3, 0.2), out(0.02, -0.3, -0.2), 0.03), bar(out(-0.35, -0.38, 0.2), out(0.36, -0.34, 0.2), 0.02), bar(out(-0.35, -0.38, -0.2), out(0.36, -0.34, -0.2), 0.02), bar(out(-0.35, -0.38, 0.2), out(-0.35, -0.38, -0.2), 0.02));
  C.add(0xd23a30, box(0.16, 0.16, 0.5).rotateZ(Math.PI / 2 - e.a).translate(...out(0.4, -0.2)));
  C.add(BLACK, bar([-0.3, 0.2, 0.14], [-0.28, 1.1, 0.14], 0.022), bar([-0.28, 1.1, 0.14], out(-0.3, -0.36, 0.14), 0.022), bar([-0.31, 0.5, -0.1], [-0.29, 0.95, -0.1], 0.035), bar([0.3, 0.95, 0], out(0.1, 0.26), 0.028));

  // --- the writing ---
  for (const s of [1, -1]) {
    D.flank('name', s, 1.106, 1.36, 0.53, 1.12, 0.158); D.flank('door', s, 1.082, 1.85, 0.4, 0.78, 0.268); D.flank('number', s, 1.075, 2.05, 0.93, 0.18, 0.12);
    D.flank('model', s, 1.106, 1.24, -2.52, 0.6, 0.168); D.flank('signs', s, 1.126, 1.66, -0.47, 0.13, 0.146); D.flank('rolba', s, 1.126, 1.56, -0.92, 0.26, 0.1);
    D.put('post', [s * 1.075, 2.72, -0.29], [0, s > 0 ? 0.24 : -0.24, 0], [0, 0, s > 0 ? 0.075 : 0.075]); // (up the post)
  }
  D.put('triangle', [0.36, 1.78, -3.03], [-0.17, 0, 0], [0, 0.17, 0]); D.put('plate', [0, 2.16, -3.01], [-0.25, 0, 0], [0, 0.07, 0]); D.put('limit', [-0.62, 1.93, -3.03], [-0.11, 0, 0], [0, 0.11, 0]);
  D.put('warn', [0.285, 1.72, CZ - 0.12], [0, 0, -0.1], [0, 0.1, 0]);

  const skin = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.12 }), rough = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.2, side: THREE.DoubleSide });
  const lamps = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.3 }); lamps.emissiveNode = null; lamps.emissive.set(0x6a4a30); lamps.emissiveIntensity = 0.9;
  const body = P.mesh(skin), glass = paint().add(0xffffff, ...panes).mesh(new THREE.MeshStandardNodeMaterial({ color: 0x2c3a46, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.42, depthWrite: false }));
  glass.castShadow = false;
  auger.add(A.mesh(rough)); impeller.add(I.mesh(rough)); chute.add(C.mesh(rough));
  group.add(body, L.mesh(lamps), D.mesh(), auger, impeller, chute, glass);

  const wheelMesh = wheelGeometry().mesh(rough), wheels = [];
  for (const [x, z] of [[1, BLOWER_FRONT], [-1, BLOWER_FRONT], [1, BLOWER_REAR], [-1, BLOWER_REAR]]) {
    const mesh = new THREE.Group(), w = wheels.length ? wheelMesh.clone() : wheelMesh; // (one geometry for the four)
    w.rotation.y = x > 0 ? 0 : Math.PI;
    mesh.position.set(x * 0.98, R, z); mesh.add(w); group.add(mesh);
    wheels.push({ mesh, r: R, front: z > 0 });
  }
  return {
    group, wheels, auger, impeller, chute,
    drive: { speed: 6.5, reverseSpeed: 2.6, acceleration: 1.7, powerSpeed: 0, rolling: 0.45, drag: 0, coast: 1.4, brake: 5, wheelbase: 1.9, grip: 6.5, cornering: 5.5 },
    dims: { halfW: 1.25, halfL: 2.85, top: 3.5, mass: 7200 }, chase: [10.5, 4.2], label: 'Snow blower',
    seat: { seat: new THREE.Vector3(0, 2.02, 0.05), bars: new THREE.Vector3(0, 2.32, 0.67), wheel: { at: [0, 2.32, 0.67], rake: Math.PI / 2 - 0.35, radius: 0.18 }, gripHalf: 0.17, bracket: new THREE.Vector3(0, 1.72, 0.8), crankLength: 0, pedalHalf: 0.14, lean: 0.08 }
  };
}
