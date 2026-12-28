import * as THREE from 'three/webgpu';
import { Fn, float, int, vec2, vec3, vec4, attribute, uniform, uniformArray, varying, instanceIndex, positionGeometry, normalGeometry, normalView, positionViewDirection, cameraPosition, cameraProjectionMatrix, modelWorldMatrix, screenSize, transformNormalToView, abs, clamp, cos, cross, dot, exp, floor, fract, length, max, min, mix, normalize, pow, sin, smoothstep, step } from 'three/tsl';
import { QUALITY } from './quality.js';
import { POSES, bakeFigure } from './mission-people.js';
import { bodies, coarse, refilled } from './character/baked.js';
import { newFigures } from './character/in-game.js';
import { Hull, both, smooth, through, cov, line } from './vehicle-kit.js';

// js/paraglider-model.js
// The paraglider of js/missions-paraglide.js and js/paraglide-free.js (and, in its far shape, the others over the valley,
// js/sky-gliders.js), built in code after photographs:
//   the wing    11.5 m flat, 25.6 m², an elliptical plan of 46 cells bulging between their ribs, arched, its tips drawn
//               down and back, the cells' mouths under the leading edge. Its shape is a frame a rib (place, chord, fill),
//               written every frame; the vertices hang between two ribs. So the one mesh flies, is braked, lies on the
//               slope behind the pilot, comes up and collapses. The cloth lets the sun through.
//   the lines   A, B, C and the brakes, branching twice down to the risers: strips a line wide, never thinner than a
//               pixel but as faint as they are thin, so they fade out instead of flickering
//   the gear    the harness with its back protector, straps, carabiners, the helmet, the gloves: one mesh, each piece
//               carried by its bone of the pilot
// Three draws. The group stands at the carabiners' middle, its axes the world's.

const BULGE = 0.17, DIP = 0.24; // how far a cell bulges (of its width), how far full brakes draw the trailing edge down (of the chord)
const clamp1 = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

// ---- The wing at rest: over the carabiners, x to the pilot's left, y up the lines, z ahead ------------------------------------
export const WING = {
  half: 5.75, area: 25.6, tip: 0.17, power: 2.5, // m along the cloth, m², the tip's share of the chord, how full the plan is
  arc: 1.2, bend: 1.15, // rad the cloth leans at the tips, how late it bends
  lines: 6.85, sweep: 0.55, // m from the carabiners to the middle; the tips' way back
  thick: 0.165, ref: 0.35 // the profile's height; where on the chord a rib's frame sits
};
const plan = (s) => WING.tip + (1 - WING.tip) * Math.sqrt(Math.max(0, 1 - Math.abs(s) ** WING.power));
const ROOT = (() => { let sum = 0; for (let i = 0; i < 400; i++) sum += plan((i + 0.5) / 400); return WING.area / (2 * WING.half * (sum / 400)); })();
/** The chord (m) at s: -1 the right tip .. 0 the middle .. 1 the left tip */
export const chordAt = (s) => ROOT * plan(s);
/** The ribs of a wing of `cells` cells, flying: { s, x, y, z, chord } */
export function restRibs(cells) {
  const lean = (s) => WING.arc * Math.abs(s) ** WING.bend, N = 240, X = [0], Y = [0];
  for (let i = 0; i < N; i++) { const a = lean((i + 0.5) / N), d = WING.half / N; X.push(X[i] + Math.cos(a) * d); Y.push(Y[i] - Math.sin(a) * d); }
  const at = (list, s) => { const f = Math.min(N - 1e-6, Math.abs(s) * N), i = Math.floor(f); return lerp(list[i], list[i + 1], f - i); };
  return Array.from({ length: cells + 1 }, (_, i) => {
    const s = -1 + (2 * i) / cells;
    return { s, x: Math.sign(s) * at(X, s), y: WING.lines + at(Y, s), z: -WING.sweep * Math.abs(s) ** 3, chord: chordAt(s) };
  });
}
/** The profile's skins over the chord (share u from the leading edge), as shares of the chord */
export function profile(u, upper) {
  const y = 5 * WING.thick * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
  return 0.035 * Math.sin(Math.PI * Math.min(1, u * 1.12)) + (upper ? y : -0.5 * y);
}
const profileNormal = (u, upper) => {
  const e = 0.004, a = Math.max(0, u - e), b = Math.min(1, u + e);
  if (u < 1e-6) return [upper ? 0.35 : -0.35, 0.94];
  const dy = profile(b, upper) - profile(a, upper), dz = -(b - a), l = Math.hypot(dy, dz) || 1;
  return upper ? [-dz / l, dy / l] : [dz / l, -dy / l];
};

const NEAR = { cells: 46, across: 4, up: [0, 0.008, 0.03, 0.07, 0.13, 0.21, 0.32, 0.45, 0.6, 0.76, 0.9, 1], low: [0, 0.012, 0.06, 0.12, 0.26, 0.46, 0.7, 0.88, 1], rows: 12 };
const PHONE = { cells: 34, across: 2, up: [0, 0.012, 0.05, 0.12, 0.24, 0.42, 0.64, 0.84, 1], low: [0, 0.012, 0.06, 0.2, 0.5, 0.82, 1], rows: 9 };
const FAR = { step: 2, across: 1, up: [0, 0.06, 0.3, 0.68, 1], low: [0, 0.3, 1] };

/**
 * The cloth: `position` [chord share ahead of the frame, height as a share of the chord, how far it bulges], `normal` [along
 * the span, up, ahead], `cell` [the rib on its right, how far on to the next (`step` ribs on), the chord's share, upper skin]
 */
function clothGeometry(cells, { across, up, low, step: skip = 1 }) {
  const pos = [], nrm = [], cell = [], index = [];
  const put = (i, w, u, upper, n, bulge) => {
    pos.push(WING.ref - u, profile(u, upper), bulge); nrm.push(...n.map((v) => Math.round(clamp1(v, -1, 1) * 127))); cell.push(i, Math.round(w * 255), Math.round(u * 255), upper ? 255 : 0);
    return pos.length / 3 - 1;
  };
  for (let i = 0; i < cells; i += skip) for (const upper of [true, false]) {
    const us = upper ? up : low, rows = us.map((u) => {
      const [ny, nz] = profileNormal(u, upper), full = smooth(0, 0.05, u) * (1 - smooth(0.72, 1, u) * 0.85) * (upper ? 1 : 0.72);
      return Array.from({ length: across + 1 }, (_, k) => put(i, k / across, u, upper, [0, ny, nz], full));
    });
    for (let j = 0; j + 1 < rows.length; j++) for (let k = 0; k < across; k++) {
      const a = rows[j][k], b = rows[j][k + 1], c = rows[j + 1][k + 1], d = rows[j + 1][k];
      index.push(...(upper ? [a, b, c, a, c, d] : [a, c, b, a, d, c]));
    }
  }
  // the tips' outer ribs
  for (const [i, w, f] of [[0, 0, -1], [cells - skip, 1, 1]]) {
    const top = low.map((u) => put(i, w, u, true, [f, 0, 0], 0)), under = low.map((u) => put(i, w, u, false, [f, 0, 0], 0));
    for (let j = 0; j + 1 < low.length; j++) { const q = [top[j], top[j + 1], under[j + 1], under[j]]; index.push(...(f > 0 ? [q[0], q[2], q[1], q[0], q[3], q[2]] : [q[0], q[1], q[2], q[0], q[2], q[3]])); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(nrm), 3, true));
  g.setAttribute('cell', new THREE.BufferAttribute(new Uint8Array(cell), 4, true));
  g.setIndex(index);
  return g;
}

// ---- The cloth's colours --------------------------------------------------------------------------------------------------------
/** The colour sets: the middle, the flanks, the stripes, the tips, the leading edge */
export const COLOURS = [
  [0xf7bd0c, 0xe03a16, 0xf6f4ee, 0x1549b4, 0x16336f], // yellow, red, white, blue
  [0xf3f4f0, 0x86c81a, 0x23323c, 0x5f86b8, 0x5fae12], // white, lime, slate, steel blue
  [0xf2f1ec, 0x33475f, 0xf4f2ee, 0xf07d1a, 0x26374c], // white, slate blue, orange
  [0x35a9c4, 0x4fbdd2, 0xf5f3ee, 0xd83a34, 0xd83a34] // turquoise, white, red
];
/**
 * The upper skin at s (-1..1 over the span), u (the chord's share), c: [middle, flank, stripe, tip, edge]; the drawing
 * runs outwards aft in long sweeps
 */
function design(s, u, c) {
  const a = abs(s), m = WING.half, sweep = (a0, k, bow = 0) => a.sub(u.mul(k).add(a0).add(u.mul(u.oneMinus()).mul(bow)));
  const inner = sweep(0.1, 0.24, 0.05).mul(m), outer = sweep(0.56, 0.17, 0.07).mul(m);
  let col = mix(c[1], c[0], cov(inner));
  col = mix(col, c[2], line(inner.sub(0.1), 0.045));
  // in the flank a darker sweep and a line of the middle's colour beside it
  const mid = sweep(0.3, 0.3, 0.06).mul(m);
  col = mix(col, c[1].mul(0.62), line(mid, 0.2));
  col = mix(col, c[0], line(mid.sub(0.3), 0.04));
  col = mix(col, c[2], cov(outer.negate()));
  col = mix(col, c[3], cov(float(0.52).sub(outer)));
  return mix(col, c[4], cov(u.sub(0.075).mul(2.6)));
}

/** Sun through cloth: what falls on the far side comes out on this one, in the colours of both skins; against the sun it glows */
class ClothLighting extends THREE.PhysicalLightingModel {
  direct(data, builder) {
    const { lightDirection, lightColor, reflectedLight } = data, t = builder.material.throughNode;
    const behind = clamp(dot(normalView.negate(), lightDirection).mul(0.85).add(0.15), 0.0, 1.0), glow = pow(clamp(dot(positionViewDirection, lightDirection.negate()), 0.0, 1.0), 5.0);
    reflectedLight.directDiffuse.addAssign(lightColor.mul(t).mul(behind.mul(0.26).add(glow.mul(0.12))));
    super.direct(data, builder);
  }
}
class ClothMaterial extends THREE.MeshStandardNodeMaterial {
  static get type() { return 'ClothMaterial'; }
  constructor(p) { super(p); this.throughNode = vec3(0); }
  setupLightingModel() { return new ClothLighting(); }
}

/** `ribs`: { P: [place, chord], F: [the chord's way, brake], U: [up, fill] } nodes by the rib's number; `skip`: the ribs from one cell of the geometry to the next */
function clothMaterial(ribs, cells, palette, crumple, skip) {
  const m = new ClothMaterial({ roughness: 0.52, metalness: 0 });
  const cell = attribute('cell', 'vec4'), i = int(cell.x.mul(255).add(0.5)), w = cell.y, u = cell.z, upper = cell.w, along = cell.x.mul(255).add(w.mul(skip));
  const s = varying(along.mul(2 / cells).sub(1)), vu = varying(u), vw = varying(w), vUpper = varying(upper);
  const vN = varying(vec3(0, 1, 0), 'vClothN'), vF = varying(vec3(0, 0, 1), 'vClothF');
  m.positionNode = Fn(() => {
    const j = i.add(int(skip)), pa = ribs.P.element(i), pb = ribs.P.element(j);
    const P = mix(pa, pb, w), F = mix(ribs.F.element(i), ribs.F.element(j), w), U = mix(ribs.U.element(i), ribs.U.element(j), w), chord = P.w, fill = U.w, d = pb.xyz.sub(pa.xyz), wide = max(length(d), 0.01), T = d.div(wide);
    const side = upper.mul(2).sub(1), full = positionGeometry.z.mul(fill).mul(BULGE);
    const pull = smoothstep(0.55, 1.0, u), dip = F.w.mul(pull).mul(pull).mul(DIP); // (the brakes: the trailing edge drawn down)
    const slack = sin(along.mul(2.4).add(u.mul(9))).mul(sin(u.mul(17).add(along.mul(0.9)))).mul(crumple).mul(0.09);
    const bulge = side.mul(wide).mul(full).mul(w.mul(w.oneMinus()).mul(4)).add(slack);
    const slope = side.mul(4).mul(w.mul(-2).add(1)).mul(full);
    const n = normalGeometry;
    vN.assign(normalize(U.xyz.mul(n.y).add(F.xyz.mul(n.z.add(n.y.mul(F.w).mul(pull).mul(0.9)))).add(T.mul(n.x.sub(slope)))));
    vF.assign(F.xyz);
    return P.xyz.add(F.xyz.mul(positionGeometry.x.mul(chord))).add(U.xyz.mul(positionGeometry.y.mul(fill).sub(dip).mul(chord).add(bulge)));
  })();
  const c = palette;
  const top = design(s, vu, c).toVar(), rib = min(vw, vw.oneMinus()).mul(skip).mul((2 * WING.half) / cells);
  const seam = cov(rib.sub(0.006)), near = smoothstep(0.25, 0.06, vw.fwidth()); // (near: the cells wide enough in the picture to show their folds)
  // the mouths: under the leading edge, a dark oval in every cell but the outermost
  const mv = vu.sub(0.04).div(0.019), mw = vw.sub(0.5).div(0.39), mouth = smoothstep(1.08, 0.9, length(vec2(mw, mv))).mul(vUpper.oneMinus()).mul(step(abs(s), 0.9));
  const under = mix(vec3(0.8, 0.8, 0.79), top, 0.95);
  // the seams, the tapes across the cells
  const tape = line(vu.sub(0.3).mul(2.6), 0.006).add(line(vu.sub(0.965).mul(2.6), 0.012)).mul(0.1);
  m.colorNode = mix(mix(under, top, vUpper).mul(float(1).sub(seam.mul(0.2)).sub(tape)), top.mul(0.1).add(0.012), mouth);
  m.throughNode = top.mul(float(1).sub(seam.mul(0.45)).sub(smoothstep(0.05, 0.0, rib).mul(0.16)).sub(tape)).mul(mouth.oneMinus());
  // the folds: drawn tight across the seams, strongest at the leading and the trailing edge; loose cloth on the ground
  const pucker = sin(vu.mul(210).add(floor(s.mul(cells / 2)).mul(2.3))).mul(exp(rib.mul(-26))).mul(smoothstep(0.16, 0.0, vu).add(smoothstep(0.7, 1.0, vu)).mul(0.22).add(0.09)).mul(near);
  const x = s.mul(WING.half), y = vu.mul(2.6);
  const loose = sin(x.mul(9).add(sin(y.mul(5).add(x.mul(2))).mul(2.2))).mul(0.32).add(sin(y.mul(13).add(sin(x.mul(6))).mul(1)).mul(0.24)).mul(crumple);
  m.normalNode = transformNormalToView(normalize(vN.add(vF.mul(pucker.add(loose)))));
  return m;
}

// ---- The lines --------------------------------------------------------------------------------------------------------------------
// Nodes: where lines meet; each frame their places, relative to the carabiners. Rows: A, B, C on the lower skin, D the brakes.
const ROWS = [{ u: 0.09, ahead: 0.05 }, { u: 0.33, ahead: 0 }, { u: 0.62, ahead: -0.05 }, { u: 1, ahead: -0.07 }];
const RISER = 0.44, STRAP = 7, CORD = 6;
// [colour, width (m)] of each kind: the rows' upper lines, their lower ones, the risers' webbing
const LINE_KINDS = [[0xc8402c, 0.0042], [0x2f6fb0, 0.0042], [0xa9b83a, 0.0042], [0xb98a4a, 0.0036], [0x8f2f24, 0.0056], [0x27507e, 0.0056], [0x5d6468, 0.005], [0x17191c, 0.018]];

/** The web of lines for `rows` ribs a side: { nodes, segments: [a, b, kind] } */
export function lineWeb(cells, rows) {
  const nodes = [], segments = [], ends = {}, add = (n) => nodes.push(n) - 1;
  for (const k of [1, -1]) ends[k] = { ring: add({ ring: k }), hand: add({ hand: k }), pulley: add({ top: k, row: 2, share: 0.86 }), tops: [0, 1, 2].map((row) => add({ top: k, row, share: 1 })) };
  for (const k of [1, -1]) {
    const e = ends[k];
    for (const top of e.tops) segments.push([e.ring, top, STRAP]);
    segments.push([e.pulley, e.hand, CORD]);
    ROWS.forEach(({ u }, row) => {
      const root = row < 3 ? e.tops[row] : e.pulley, first = row === 3 ? 2 : 0; // (the brakes' fan leaves the middle free)
      let level = [];
      for (let i = first; i < rows; i++) level.push(add({ rib: cells / 2 + k * Math.min(cells / 2, 1 + Math.round((i * (cells / 2 - 1)) / (rows - 1))), u }));
      for (const [t, kind] of row === 3 ? [[0.2, 3], [0.36, 3], [0.52, 3]] : [[0.2, row], [0.5, row]]) {
        const next = [];
        for (let i = 0; i < level.length; i += 2) {
          const of = level.slice(i, i + 2);
          if (of.length === 1 && next.length) { const last = next[next.length - 1]; nodes[last].of.push(of[0]); segments.push([of[0], last, kind]); continue; } // (an odd one out joins the last)
          const n = add({ of, root, t });
          for (const a of of) segments.push([a, n, kind]);
          next.push(n);
        }
        level = next;
      }
      for (const n of level) segments.push([n, root, row === 3 ? CORD : 4 + row]);
    });
  }
  return { nodes, segments, ends };
}
function lineGeometry(web) {
  const pos = [], index = [];
  web.segments.forEach(([a, b, kind], n) => {
    for (let corner = 0; corner < 4; corner++) pos.push(a, b, kind * 4 + corner);
    index.push(n * 4, n * 4 + 1, n * 4 + 3, n * 4, n * 4 + 3, n * 4 + 2);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  return g;
}
function lineMaterial(nodes) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.7, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const kinds = uniformArray(LINE_KINDS.map(([hex, w]) => { const c = new THREE.Color(hex); return new THREE.Vector4(c.r, c.g, c.b, w); }), 'vec4');
  const shown = varying(float(1), 'vLineShown'), tint = varying(vec3(0), 'vLineTint'), face = varying(vec3(0, 1, 0), 'vLineFace');
  m.positionNode = Fn(() => {
    const g = positionGeometry, kind = floor(g.z.div(4).add(0.01)), corner = g.z.sub(kind.mul(4)), end = step(1.5, corner), side = fract(corner.div(2).add(0.01)).mul(4).sub(1).clamp(-1, 1);
    const a = nodes.element(int(g.x.add(0.5))).xyz, b = nodes.element(int(g.y.add(0.5))).xyz, k = kinds.element(int(kind.add(0.5)));
    const p = mix(a, b, end), eye = cameraPosition.sub(modelWorldMatrix.mul(vec4(p, 1)).xyz), far = max(length(eye), 0.05), way = normalize(b.sub(a).add(vec3(0, 1e-5, 0)));
    const across = normalize(cross(way, eye)), pixel = far.mul(2).div(cameraProjectionMatrix.element(1).y.mul(screenSize.y));
    const strap = step(STRAP - 0.5, kind), real = k.w.mul(mix(smoothstep(0.0, 5.0, far).mul(0.65).add(0.35), float(1), strap)), wide = max(real, pixel.mul(1.15)); // (drawn a little stout, but not before the eye)
    shown.assign(mix(clamp(real.div(wide), 0.0, 1.0).pow(0.62), float(1), strap).mul(smoothstep(230.0, 70.0, far)));
    tint.assign(k.xyz);
    face.assign(normalize(eye.div(far).add(vec3(0, 0.6, 0))));
    return p.add(across.mul(side).mul(wide).mul(0.5));
  })();
  m.colorNode = tint; m.opacityNode = shown; m.normalNode = transformNormalToView(face);
  return m;
}

// ---- The harness, the helmet, the gloves -----------------------------------------------------------------------------------------
// In their bones' frames as at rest (js/pedestrians.js): the harness about the pelvis' joint, sat in; the helmet about its
// middle; a glove at the wrist, the fingers down. A part's number: the bone x 16 + how it is painted.
const BONES = { hips: 0, head: 1, left: 2, right: 3 }, PAINT = { TINT: 0, HARNESS: 1, HELMET: 2, METAL: 3 };
/** The carabiners in the pelvis' frame */
export const RING = [0.2, 0.386, 0.17];
const BACK = [[0, 0.5, -0.15], [0.2, 0.32, -0.15], [0.42, 0.06, -0.17], [0.56, -0.1, -0.13], [0.7, -0.16, 0.0], [1, -0.13, 0.34]]; // [t, y, z] against the pilot's back and thighs
const DEEP = [[0, 0.04], [0.06, 0.1], [0.2, 0.17], [0.42, 0.2], [0.58, 0.2], [0.75, 0.15], [0.92, 0.09], [1, 0.03]], BROAD = [[0, 0.13], [0.08, 0.17], [0.3, 0.215], [0.5, 0.235], [0.75, 0.23], [1, 0.19]];
function harness(K) {
  const line3 = (t, k) => { let v = 0, n = 0; for (const e of [-0.06, 0, 0.06]) { v += through(BACK.map((p) => [p[0], p[k]]), clamp1(t + e)); n++; } return v / n; };
  const S = (a, t) => {
    const y = line3(t, 1), z = line3(t, 2), e = 0.02, dy = line3(clamp1(t + e), 1) - line3(clamp1(t - e), 1), dz = line3(clamp1(t + e), 2) - line3(clamp1(t - e), 2), l = Math.hypot(dy, dz) || 1;
    const ny = dz / l * -1, nz = dy / l, W = through(BROAD, t), D = through(DEEP, t), q = Math.min(1, a) * Math.PI / 2;
    const out = a <= 1 ? D * Math.cos(q) ** 0.62 : -(a - 1) * 0.2 * smooth(0.1, 0.4, t) * (1 - smooth(0.8, 1, t)), x = W * Math.sin(q) ** 0.62;
    return [x, y + ny * out, z + nz * out];
  };
  K.as(BONES.hips * 16 + PAINT.HARNESS).surface(S, [0, 0.2, 0.42, 0.62, 0.78, 0.9, 1, 1.45], [0, 0.03, 0.09, 0.18, 0.28, 0.38, 0.47, 0.56, 0.65, 0.76, 0.88, 0.96, 1], { both: true, out: (p) => [p[0], p[1] - 0.15, p[2] - 0.12] });
  const web = (points, w = 0.03, hex = 0x15171a) => { K.as(BONES.hips * 16, hex); for (let i = 0; i + 1 < points.length; i++) K.bar(points[i], points[i + 1], w, 0.006); };
  both((s) => {
    const [x, y, z] = RING;
    web([[s * 0.1, 0.49, -0.17], [s * 0.115, 0.545, -0.08], [s * 0.125, 0.53, 0.03], [s * 0.135, 0.43, 0.125], [s * 0.165, 0.26, 0.15], [s * 0.19, 0.1, 0.13], [s * 0.215, -0.03, 0.06]], 0.045);
    web([[s * x, y - 0.03, z], [s * 0.205, 0.2, 0.15], [s * 0.225, 0.02, 0.1], [s * 0.225, -0.08, 0.14]]);
    web([[s * x, y - 0.03, z], [s * 0.235, 0.24, 0.02], [s * 0.22, 0.12, -0.14]]);
    // the carabiner; the buckles
    K.as(BONES.hips * 16 + PAINT.METAL, 0xb9bec3).add(new THREE.TorusGeometry(0.034, 0.0065, 5, 9).scale(0.75, 1.25, 1), s * x, y, z, 0, Math.PI / 2, 0);
    K.as(BONES.hips * 16 + PAINT.METAL, 0x4b5157).box(0.048, 0.024, 0.01, s * 0.14, 0.4, 0.138).box(0.034, 0.03, 0.01, s * 0.045, 0.3, 0.16);
  });
  web([[-0.17, 0.3, 0.155], [0.17, 0.3, 0.155]], 0.028);
  K.as(BONES.hips * 16, 0xd8261c).soft(0.02, 0.09, 0.07, 0.008, -0.245, -0.03, 0.02, 0, 0, 0, 1); // (the reserve's handle)
}
function helmet(K, phone) {
  const n = phone ? 7 : 10, rows = phone ? 6 : 8;
  // over the crown (v 0) down to its rim: high over the brow, down over the ears and the neck; there it turns in
  const rim = (u) => 1.42 + 0.75 * smooth(0.18, 0.42, u) - 0.1 * smooth(0.55, 1, u);
  const S = (u, v) => {
    const a = u * Math.PI, b = Math.min(1, v) * rim(u), k = v > 1 ? 1 - (v - 1) * 0.16 : 1, back = u > 0.5 ? 1.06 : 1;
    return [0.122 * k * Math.sin(a) * Math.sin(b) ** 0.9, 0.132 * Math.cos(b) * (b > Math.PI / 2 ? 1.02 : 1), 0.152 * k * back * Math.cos(a) * Math.sin(b) ** 0.92];
  };
  const list = (k, to = 1) => Array.from({ length: k + 1 }, (_, i) => (i / k) * to);
  K.as(BONES.head * 16 + PAINT.HELMET).surface(S, list(n), [...list(rows).map((v) => Math.max(v, 0.01)), 1.6], { both: true, out: (p) => p });
  K.as(BONES.head * 16, 0x17191c);
  both((s) => K.bar([s * 0.1, -0.07, 0.02], [s * 0.066, -0.15, 0.04], 0.018, 0.005).bar([s * 0.066, -0.15, 0.04], [s * 0.03, -0.195, 0.06], 0.018, 0.005));
  K.bar([-0.031, -0.195, 0.06], [0.031, -0.195, 0.06], 0.018, 0.005);
}
// The brake's handle across the palm; the figures of js/character have gloves of their own on (their fists are nearer to the forearm's line)
const HANDLE = () => (newFigures() ? { x: 0.03, y: -0.082 } : { x: 0.086, y: -0.11 });
function glove(K, side, phone) {
  const bone = side > 0 ? BONES.left : BONES.right, at = HANDLE();
  K.as(bone * 16, 0xd8261c).bar([-side * at.x, at.y, -0.055], [-side * at.x, at.y, 0.055], 0.016, 0.014);
  if (newFigures()) return;
  // round the figures' hands (js/person-models.js: the palm to the body, half closed), the cuff over the sleeve:
  // [y, half across, half along z, towards the body, ahead]
  const rings = [[0.055, 0.054, 0.063, 0, 0.002], [0, 0.052, 0.062, 0.006, 0.004], [-0.05, 0.049, 0.064, 0.018, 0.003], [-0.085, 0.05, 0.072, 0.033, 0.002], [-0.125, 0.048, 0.071, 0.04, 0], [-0.158, 0.034, 0.05, 0.036, -0.014], [-0.192, 0.029, 0.037, 0.043, -0.013], [-0.228, 0.01, 0.016, 0.05, -0.01]], seg = phone ? 6 : 10;
  const S = (u, v) => { const i = Math.min(rings.length - 2, Math.floor(v)), f = v - i, r = rings[i].map((x, k) => lerp(x, rings[i + 1][k], f)), a = u * 2 * Math.PI; return [r[1] * Math.sin(a) - side * r[3], r[0], r[2] * Math.cos(a) + r[4]]; };
  K.surface(S, Array.from({ length: seg + 1 }, (_, i) => i / seg), rings.map((_, i) => i), { out: (p) => [p[0] + side * 0.02, (p[1] + 0.08) * 0.15, p[2]], part: () => bone * 16, hex: 0x1d2023 });
  K.as(bone * 16, 0x1d2023).soft(0.034, 0.08, 0.034, 0.013, -side * 0.05, -0.085, 0.05, 0.4, 0, side * 0.3, 1).as(bone * 16, 0x3a4046).cyl(0.061, 0.018, 'y', 0, 0.036, 0, seg);
}
function gearGeometry(phone) { const K = new Hull(); harness(K); helmet(K, phone); both((s) => glove(K, s, phone)); return K.geometry(); }
const spin = (q, v) => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2));
function gearMaterial(bones, stand) {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, metalness: 0 });
  const t = attribute('tint', 'vec4'), id = floor(t.w.mul(255).add(0.5)), bone = floor(id.div(16).add(0.01)), paint = varying(id.sub(bone.mul(16))), n = varying(vec3(0, 1, 0), 'vGearN');
  const is = (v) => step(abs(paint.sub(v)), 0.5);
  m.positionNode = Fn(() => {
    const p = positionGeometry, at = int(bone.add(0.5)).mul(2), q = bones.element(at), o = bones.element(at.add(1));
    // standing, the harness' seat hangs down behind the legs: it folds at the hips
    const f = smoothstep(-0.1, 0.12, p.z.mul(0.9).sub(p.y.mul(0.5))).mul(is(PAINT.HARNESS)).mul(stand).mul(1.35), c = cos(f), k = sin(f), hy = -0.05, hz = -0.1;
    const fold = (y, z) => vec2(y.mul(c).sub(z.mul(k)), y.mul(k).add(z.mul(c)));
    const a = fold(p.y.sub(hy), p.z.sub(hz)), b = fold(normalGeometry.y, normalGeometry.z);
    n.assign(spin(q, vec3(normalGeometry.x, b)));
    return spin(q, vec3(p.x, a.x.add(hy), a.y.add(hz)).mul(o.w)).add(o.xyz);
  })();
  const p = positionGeometry, x = abs(p.x), flat = t.xyz.mul(t.xyz);
  // the harness: a mustard back, the sides black, a grey keel under the seat; piping, a pocket's zip, the quilting's seams
  const back = p.z.add(0.27).sub(p.y.add(0.2).mul(0.33)), keel = p.y.add(0.17).sub(p.z.mul(0.22));
  let h = mix(vec3(0.022, 0.024, 0.028), vec3(0.56, 0.38, 0.045), cov(back));
  h = mix(h, vec3(0.1, 0.115, 0.13), cov(keel).mul(cov(back.negate())));
  h = mix(h, vec3(0.022, 0.024, 0.028), max(cov(p.y.add(0.2)).mul(cov(back)), max(line(x.sub(0.125), 0.007), line(p.y.sub(0.33), 0.006).mul(cov(x.sub(0.125)))).mul(cov(back)).mul(cov(float(-0.2).sub(p.y)))));
  h = mix(h, vec3(0.62, 0.09, 0.03), line(back, 0.006));
  h = mix(h, vec3(0.55, 0.57, 0.58), line(p.y.sub(0.1), 0.011).mul(cov(x.sub(0.1))).mul(cov(back)));
  // the helmet: white, a dark band round its rim, a blue and a red sweep over the crown, the vents
  const low = p.y.add(0.045).add(smoothstep(-0.02, 0.1, p.z).mul(-0.085)), vent = length(vec2(x.sub(0.045).div(0.013), p.z.sub(0.02).div(0.042)));
  let e = mix(vec3(0.82, 0.83, 0.82), vec3(0.03, 0.033, 0.04), cov(low));
  e = mix(e, vec3(0.02, 0.09, 0.4), line(low.sub(0.026), 0.008));
  e = mix(e, vec3(0.62, 0.05, 0.02), line(low.sub(0.042), 0.004));
  e = mix(e, vec3(0.02), smoothstep(1.06, 0.92, vent).mul(step(0.05, p.y)));
  m.colorNode = flat.mul(is(PAINT.TINT).add(is(PAINT.METAL))).add(h.mul(is(PAINT.HARNESS))).add(e.mul(is(PAINT.HELMET)));
  m.roughnessNode = float(0.82).sub(is(PAINT.HELMET).mul(0.5)).sub(is(PAINT.METAL).mul(0.5));
  m.metalnessNode = is(PAINT.METAL).mul(0.8);
  m.normalNode = transformNormalToView(normalize(n));
  return m;
}

// ---- The far shape, for the others over the valley ---------------------------------------------------------------------------------
/** Wing and pilot in a pod, flying straight, at rest: ~250 triangles for an InstancedMesh; `cell` [span, chord, upper skin (0.5: the pilot), the pilot's grey] */
export function farGliderGeometry() {
  const cells = 12, ribs = restRibs(cells), g = clothGeometry(cells, { ...FAR, step: 1 }), src = g.attributes, pos = [], nrm = [], cell = [], index = [...g.index.array];
  const ups = ribs.map((r, i) => { const a = ribs[Math.max(0, i - 1)], b = ribs[Math.min(cells, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y); return [(a.y - b.y) / l, (b.x - a.x) / l]; });
  for (let v = 0; v < src.position.count; v++) {
    const i = src.cell.array[v * 4] + (src.cell.array[v * 4 + 1] ? 1 : 0), r = ribs[i], [ux, uy] = ups[i], h = src.position.getY(v) * r.chord, n = [src.normal.getX(v), src.normal.getY(v), src.normal.getZ(v)];
    pos.push(r.x + ux * h, r.y + uy * h, r.z + src.position.getX(v) * r.chord);
    nrm.push(...[ux * n[1] + uy * n[0], uy * n[1] - ux * n[0], n[2]].map((x) => Math.round(clamp1(x, -1, 1) * 127)));
    cell.push(Math.round((i / cells) * 255), src.cell.array[v * 4 + 2], src.cell.array[v * 4 + 3], 0);
  }
  const loft = (rings, grey, seg = 6) => rings.forEach(([z, y, rx, ry], j) => {
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * 2 * Math.PI, n = pos.length / 3, l = k === seg - 1 ? n - seg + 1 : n + 1;
      pos.push(rx * Math.cos(a), y + ry * Math.sin(a), z); nrm.push(Math.round(127 * Math.cos(a)), Math.round(127 * Math.sin(a)), 0); cell.push(0, 0, 128, grey);
      if (j) index.push(n, n - seg, l - seg, n, l - seg, l);
    }
  });
  loft([[-0.75, -0.12, 0.05, 0.1], [-0.45, -0.18, 0.24, 0.3], [0.05, -0.36, 0.25, 0.27], [0.75, -0.36, 0.18, 0.17], [1.25, -0.3, 0.04, 0.05]], 45);
  if (bodies()) { // (whoever sits in it, from the harness up: js/character/baked.js)
    const f = coarse(bakeFigure('marshal', { ...POSES.stand, hip: [0, 0.2, 0], hipR: [-0.35, 0, 0], spine: [0.12, 0, 0], head: [0.2, 0, 0], hands: [[0.27, 1.02, 0.12], [-0.27, 1.02, 0.12]], elbows: [[1, -0.5, 0.1], [-1, -0.5, 0.1]] }, { low: true, far: true }), 0.1), grey = [110, 45, 230, 175, 60, 60, 60];
    for (let i = 0; i < f.count; i += 3) {
      if (f.role[i] === 1 || Math.max(f.position[i * 3 + 1], f.position[i * 3 + 4], f.position[i * 3 + 7]) < 0.25) continue;
      for (let v = i; v < i + 3; v++) { index.push(pos.length / 3); pos.push(f.position[v * 3], f.position[v * 3 + 1] - 0.56, f.position[v * 3 + 2] - 0.12); nrm.push(...f.normal.slice(v * 3, v * 3 + 3).map((x) => Math.round(clamp1(x, -1, 1) * 127))); cell.push(0, 0, 128, grey[f.role[v]]); }
    }
  } else loft([[-0.32, 0.26, 0.02, 0.02], [-0.25, 0.26, 0.12, 0.13], [-0.1, 0.26, 0.12, 0.13], [-0.03, 0.26, 0.02, 0.02]], 230);
  if (!bodies()) loft([[-0.28, 0.02, 0.02, 0.02], [-0.22, 0.08, 0.25, 0.26], [-0.12, 0.08, 0.25, 0.26], [-0.06, 0.02, 0.02, 0.02]], 110);
  g.dispose();
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(nrm), 3, true)); G.setAttribute('cell', new THREE.BufferAttribute(new Uint8Array(cell), 4, true)); G.setIndex(index);
  return G;
}
/** `count` of them, each in the next colour set */
export function farGliders(count) {
  const palette = uniformArray(COLOURS.flatMap((set) => set.map((hex) => { const c = new THREE.Color(hex); return new THREE.Vector4(c.r, c.g, c.b, 1); })), 'vec4');
  const cell = varying(attribute('cell', 'vec4')), set = int(varying(float(instanceIndex)).add(1.5)).mod(COLOURS.length).mul(5), pilot = step(abs(cell.z.sub(0.5)), 0.2), upper = step(0.8, cell.z);
  const top = design(cell.x.mul(2).sub(1), cell.y, [0, 1, 2, 3, 4].map((k) => palette.element(set.add(k)).xyz)).toVar();
  const m = new ClothMaterial({ roughness: 0.6, metalness: 0 });
  m.colorNode = mix(mix(mix(vec3(0.8, 0.8, 0.79), top, 0.95), top, upper), vec3(cell.w.mul(cell.w)), pilot);
  m.throughNode = top.mul(pilot.oneMinus());
  const mesh = new THREE.InstancedMesh(refilled(farGliderGeometry(), farGliderGeometry), m, count);
  mesh.name = 'Paragliders over the valley';
  return mesh;
}

// ---- The pilot -----------------------------------------------------------------------------------------------------------------------
// (the bones as js/pedestrians.js PersonRig has them)
const PELVIS = 0, CHEST = 1, HEAD = 2, FOREARM = [4, 6], THIGH = [7, 11], FOOT = [9, 13], TOE = [10, 14], AX = new THREE.Vector3(1, 0, 0), AZ = new THREE.Vector3(0, 0, 1), ARM_BIND = 0.14, WRIST = 0.25;
const _p = new THREE.Vector3(), _w = new THREE.Vector3(), _t = new THREE.Vector3(), _qp = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _qh = new THREE.Quaternion(), _qt = new THREE.Quaternion();
const tilt = (q, a) => q.multiply(_qt.setFromAxisAngle(AX, a));
/**
 * Sat in the harness under the carabiners at C, all of it turned by Q: leaning back, the knees bent, the feet ahead; `down` 0-1
 * upright, the legs under the body for the landing; `push` 0-1 the legs stretched on the speed bar; `back`: m further from the
 * carabiners (the first-person camera's). The arms are PersonRig.reachArm()'s.
 */
export function seatPilot(rig, C, Q, yaw, { down = 0, push = 0, back = 0 } = {}) {
  const s = rig.s, j = rig.bind, joint = (bone, of, q, at, out) => out.copy(j[bone]).sub(j[of]).multiplyScalar(s).applyQuaternion(q).add(at);
  rig.yaw = yaw; rig.placed = true; rig.gait = 0; rig.run = 0; rig.speed = 0;
  tilt(_qp.copy(Q), -0.34 + 0.32 * down - 0.12 * push);
  _p.set(0, -RING[1], -RING[2]).multiplyScalar(s).applyQuaternion(_qp).add(_w.set(0, 0, -back).applyQuaternion(Q)).add(C);
  rig.x = C.x; rig.z = C.z; rig.pelvisY = _p.y;
  rig.writeBone(PELVIS, _qp, _p);
  tilt(_qc.copy(_qp), 0.12);
  rig.writeBone(CHEST, _qc, joint(CHEST, PELVIS, _qp, _p, _v));
  tilt(_qh.copy(Q), 0.06);
  rig.writeBone(HEAD, _qh, joint(HEAD, CHEST, _qc, _w.copy(_v), _v));
  for (let i = 0; i < 2; i++) {
    const side = i ? -1 : 1;
    _t.set(side * (0.12 + 0.03 * down), -0.4 + 0.17 * push - 0.46 * down, 0.47 + 0.26 * push - 0.36 * down).multiplyScalar(s).applyQuaternion(Q).add(_p);
    rig.feet[i].contact = 0;
    joint(THIGH[i], PELVIS, _qp, _p, _w);
    const ankle = _t.copy(rig.solveLeg(i, _w, _t, yaw));
    tilt(_qh.copy(Q), -0.3 * (1 - down) + 0.25 * push);
    rig.writeBone(FOOT[i], _qh, ankle);
    rig.writeBone(TOE[i], _qh, joint(TOE[i], FOOT[i], _qh, ankle, _v));
  }
}
/** The shell of the helmet about its middle (half its width, height, length), as the hair has to fit under it */
const SHELL = [0.112, 0.122, 0.146];
/** The figure's geometry with its hair tucked under the helmet (`cap`: dress()): all but the places shared with the one given; null: nothing to read or to tuck */
export function hairTucked(geometry, cap) {
  const p = geometry?.attributes.position, k = geometry?.attributes.skin;
  if (!p?.array?.length || !k?.array?.length) return null;
  const at = p.clone(), y0 = 1.52 + cap.y - 0.118 * cap.s, z0 = -0.012 + cap.z - 0.004;
  let moved = 0;
  for (let i = 0; i < p.count; i++) {
    if ((k.getZ(i) > 0.5 ? k.getY(i) : k.getX(i)) !== HEAD) continue;
    const x = p.getX(i) / cap.s, y = (p.getY(i) - y0) / cap.s, z = (p.getZ(i) - z0) / cap.s;
    if (y < (z > 0 ? 0.035 : -0.03)) continue;
    const r = Math.hypot(x / SHELL[0], y / SHELL[1], z / SHELL[2]);
    if (r <= 1) continue;
    at.setXYZ(i, (x / r) * cap.s, (y / r) * cap.s + y0, (z / r) * cap.s + z0); moved++;
  }
  if (!moved) return null;
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geometry.attributes)) g.setAttribute(name, name === 'position' ? at : a);
  g.setIndex(geometry.index); g.boundingSphere = geometry.boundingSphere; g.userData = { ...geometry.userData };
  return g;
}
/** A bone's rotation and its joint's place, in the world */
function boneOf(rig, bone, q, at) {
  const a = rig.pose, o = bone * 8;
  q.set(a[o], a[o + 1], a[o + 2], a[o + 3]);
  return at.copy(rig.bind[bone]).multiplyScalar(rig.s).applyQuaternion(q).add(_t.set(a[o + 4], a[o + 5], a[o + 6]));
}

// ---- The whole of it, moved ---------------------------------------------------------------------------------------------------------
const _Q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3();
const wave = (t, k) => Math.sin(t * 1.7 + k) * 0.6 + Math.sin(t * 3.1 + k * 2.3) * 0.4;
const jitter = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v) - 0.5; };

export class ParagliderModel {
  constructor({ set = 0, phone = QUALITY.mobile } = {}) {
    const lod = phone ? PHONE : NEAR, n = lod.cells;
    this.cells = n;
    this.rest = restRibs(n);
    const list = () => Array.from({ length: n + 1 }, () => new THREE.Vector4(0, 0, 0, 1));
    this.P = list(); this.F = list(); this.U = list();
    this.web = lineWeb(n, lod.rows);
    this.nodes = this.web.nodes.map(() => new THREE.Vector4());
    this.bones = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 1));
    this.crumple = uniform(0); this.stand = uniform(1);
    this.palette = COLOURS[set % COLOURS.length].map((hex) => uniform(new THREE.Color(hex)));
    this.near = clothGeometry(n, lod);
    this.far = clothGeometry(n, FAR);
    this.skip = uniform(1);
    const ribs = { P: uniformArray(this.P, 'vec4'), F: uniformArray(this.F, 'vec4'), U: uniformArray(this.U, 'vec4') };
    this.canopy = new THREE.Mesh(this.near, clothMaterial(ribs, n, this.palette, this.crumple, this.skip));
    this.canopy.name = 'Paraglider wing';
    this.canopy.castShadow = !phone;
    this.lines = new THREE.Mesh(lineGeometry(this.web), lineMaterial(uniformArray(this.nodes, 'vec4')));
    this.lines.name = 'Paraglider lines';
    this.lines.renderOrder = 2;
    this.gear = new THREE.Mesh(gearGeometry(phone), gearMaterial(uniformArray(this.bones, 'vec4'), this.stand));
    this.gear.name = 'Paraglider harness';
    this.gear.castShadow = !phone;
    this.group = new THREE.Group();
    this.group.name = 'Paraglider';
    this.group.add(this.canopy, this.lines, this.gear);
    for (const m of this.group.children) m.frustumCulled = false; // (they leave their boxes; it is what the camera follows)
    this.laid = this.rest.map(() => ({ x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: -1 }));
    this.laidAt = null;
    this.riser = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, 0)];
    this.hands = [new THREE.Vector3(), new THREE.Vector3()];
    this.time = 0;
  }

  /** Where the wing lies on the ground round the pilot at C, heading h: spread in an arc behind for the launch, or dropped there after a landing */
  lay(C, h, groundAt, dropped) {
    const sn = Math.sin(h), cs = Math.cos(h);
    this.rest.forEach((r, i) => {
      const a = r.s * (dropped ? 0.62 : 0.78), far = (dropped ? 5.1 : 6.2) + (dropped ? jitter(i) * 0.25 + Math.sin(r.s * 7) * 0.25 : 0);
      const x = Math.sin(a) * (dropped ? 6.3 : 6.9), z = -Math.cos(a) * far + 0.2, fx = Math.sin(a * 0.75) + (dropped ? jitter(i + 7) * 0.35 : 0), fz = -Math.cos(a * 0.75);
      const L = this.laid[i], wx = C.x + cs * x + sn * z, wz = C.z - sn * x + cs * z, dx = cs * fx + sn * fz, dz = -sn * fx + cs * fz;
      const hi = groundAt(wx + dx * 0.35 * r.chord, wz + dz * 0.35 * r.chord), lo = groundAt(wx - dx * 0.65 * r.chord, wz - dz * 0.65 * r.chord);
      const l = Math.hypot(1, (hi - lo) / r.chord);
      L.x = wx; L.z = wz; L.y = Math.max(groundAt(wx, wz), lerp(lo, hi, 0.65)) + 0.05;
      L.fx = dx / l; L.fy = (hi - lo) / r.chord / l; L.fz = dz / l;
    });
    this.laidAt = { x: C.x, z: C.z, h, dropped };
  }

  /**
   * The ribs. `up` 0 on the ground .. 1 overhead; `dropped`: on its way down after the landing, not up; pitch, roll (rad);
   * brakes [left, right]
   */
  shape(C, { heading, pitch, roll, brakes, up, dropped, groundAt, dt }) {
    const t = this.time += dt, n = this.cells, sn = Math.sin(heading), cs = Math.cos(heading);
    _Q.setFromEuler(_e.set(pitch, heading, roll, 'YXZ'));
    if (up < 1 && (!this.laidAt || this.laidAt.dropped !== dropped || (up === 0 && !dropped && (Math.hypot(this.laidAt.x - C.x, this.laidAt.z - C.z) > 0.1 || Math.abs(this.laidAt.h - heading) > 0.01)))) this.lay(C, heading, groundAt, dropped);
    if (up >= 1) this.laidAt = null;
    for (let i = 0; i <= n; i++) {
      const r = this.rest[i], a = Math.abs(r.s), P = this.P[i], F = this.F[i], U = this.U[i];
      // it breathes: the tips work a little, the chord nods
      const tips = a * a, w = wave(t * 1.3, r.s * 4 + 1), nod = 0.012 * w + 0.03 * tips * wave(t * 1.9, r.s * 9);
      _a.set(r.x + 0.035 * tips * w * Math.sign(r.s), r.y + 0.05 * tips * wave(t, r.s * 3), r.z).applyQuaternion(_Q);
      _b.set(0, Math.sin(nod - 0.05 * tips), Math.cos(nod - 0.05 * tips)).applyQuaternion(_Q);
      F.w = clamp1((r.s > 0 ? brakes[0] : brakes[1]) * (0.3 + 0.7 * smooth(0.1, 0.6, a)) * (1 - 0.35 * smooth(0.85, 1, a)) + 0.03 * wave(t * 2.3, r.s * 13), -0.1, 1);
      let fill = 1;
      if (up < 1) {
        const L = this.laid[i], own = clamp1(up * 1.3 - (dropped ? 0.14 * (0.5 + 0.5 * Math.sin(r.s * 4 + 1)) : 0.3 * a * a)), e = own * own * (3 - 2 * own);
        // round the pilot, from behind on the ground to overhead: in the plane of the heading (ahead: 0, up: a quarter turn)
        const lx = L.x - C.x, lz = L.z - C.z, ly = L.y - C.y, side = (x, z) => cs * x - sn * z, ahead = (x, z) => sn * x + cs * z;
        const turn = (y, z) => { const v = Math.atan2(y, z); return v < -1 ? v + 2 * Math.PI : v; };
        const zf = ahead(_a.x, _a.z), zl = ahead(lx, lz), th = lerp(turn(ly, zl), turn(_a.y, zf), e), rf = Math.hypot(_a.y, zf), rad = lerp(Math.min(Math.hypot(ly, zl), rf * 1.03), rf, smooth(0, 0.6, e));
        const x = lerp(side(lx, lz), side(_a.x, _a.z), e), y = Math.sin(th) * rad, z = Math.cos(th) * rad;
        const psiF = turn(_b.y, ahead(_b.x, _b.z)), psiL = turn(L.fy, ahead(L.fx, L.fz)), psi = lerp(psiL, th - Math.PI / 2 + psiF, smooth(0, dropped ? 0.3 : 0.42, e)), fx = lerp(side(L.fx, L.fz), 0, e);
        _a.set(cs * x + sn * z, y, -sn * x + cs * z);
        const k = Math.sqrt(Math.max(0, 1 - fx * fx));
        _b.set(cs * fx + sn * Math.cos(psi) * k, Math.sin(psi) * k, -sn * fx + cs * Math.cos(psi) * k);
        fill = lerp(dropped ? 0.3 : 0.4, 1, smooth(0.02, 0.5, e));
        // never under the ground, neither edge
        const over = (q) => _a.y + _b.y * q * r.chord + C.y - groundAt(C.x + _a.x + _b.x * q * r.chord, C.z + _a.z + _b.z * q * r.chord), low = Math.min(over(0), over(0.35), over(-0.65));
        const lie = 0.04 + 0.1 * r.chord * fill * (1 - smooth(0.1, 0.4, e));
        if (low < lie) _a.y += lie - low;
      }
      P.set(_a.x, _a.y, _a.z, r.chord); F.x = _b.x; F.y = _b.y; F.z = _b.z; U.w = fill;
    }
    for (let i = 0; i <= n; i++) {
      const a = this.P[Math.max(0, i - 1)], b = this.P[Math.min(n, i + 1)], F = this.F[i], U = this.U[i];
      _up.set(F.x, F.y, F.z).cross(_v.set(b.x - a.x, b.y - a.y, b.z - a.z)).normalize();
      U.x = _up.x; U.y = _up.y; U.z = _up.z;
    }
    this.crumple.value = (1 - smooth(0.25, 0.95, up)) * (dropped ? 1 : 0.55);
  }

  /** The risers' way (from the ring at `ring`, relative to C) towards the wing on `side` (0 left, 1 right) */
  riserWay(k, ring) {
    const P = this.P[Math.round(this.cells / 2 + (k ? -1 : 1) * this.cells * 0.13)];
    return this.riser[k].set(P.x - ring.x, P.y - ring.y, P.z - ring.z).normalize();
  }

  /** The lines: `rings`, `hands` [left, right] relative to C; `slack`: how much of them lies in the grass */
  string(C, rings, hands, groundAt, slack) {
    const N = this.nodes, W = this.web.nodes, mid = this.F[this.cells / 2];
    W.forEach((w, k) => {
      const o = N[k];
      if (w.ring) { const r = rings[w.ring > 0 ? 0 : 1]; o.set(r.x, r.y, r.z, 0); } else if (w.hand) { const h = hands[w.hand > 0 ? 0 : 1]; o.set(h.x, h.y, h.z, 0); } else if (w.top) {
        const i = w.top > 0 ? 0 : 1, r = rings[i], d = this.riser[i], a = ROWS[w.row].ahead * w.share;
        o.set(r.x + d.x * RISER * w.share + mid.x * a, r.y + d.y * RISER * w.share + mid.y * a, r.z + d.z * RISER * w.share + mid.z * a, 0);
      } else if (w.u !== undefined) {
        const P = this.P[w.rib], F = this.F[w.rib], U = this.U[w.rib], c = P.w, pull = smooth(0.55, 1, w.u), f = (WING.ref - w.u) * c, y = (profile(w.u, false) * U.w - F.w * pull * pull * DIP) * c;
        o.set(P.x + F.x * f + U.x * y, P.y + F.y * f + U.y * y, P.z + F.z * f + U.z * y, 0);
      }
    });
    W.forEach((w, k) => {
      if (!w.of) return;
      const o = N[k], r = N[w.root];
      let x = 0, y = 0, z = 0;
      for (const c of w.of) { x += N[c].x; y += N[c].y; z += N[c].z; }
      const m = w.of.length;
      o.set(lerp(x / m, r.x, w.t), lerp(y / m, r.y, w.t), lerp(z / m, r.z, w.t), 0);
      if (slack > 0) o.y = Math.max(o.y - slack * (0.5 + 0.5 * w.t), groundAt(C.x + o.x, C.z + o.z) - C.y + 0.03);
    });
  }

  /** The rings [left, right] on the harness as the pilot's pelvis is now, relative to C */
  ringsOf(rig, C, out) {
    boneOf(rig, PELVIS, _qp, _p);
    for (let i = 0; i < 2; i++) out[i].set(i ? -RING[0] : RING[0], RING[1], RING[2]).multiplyScalar(rig.s).applyQuaternion(_qp).add(_p).sub(C);
    return out;
  }

  /** The harness, the helmet and the gloves onto the pilot; `cap`: { y, z, s } the crown of its head (js/player-figure.js helmetFit), null: bareheaded */
  dress(rig, C, cap) {
    boneOf(rig, PELVIS, _qp, _p);
    this.carry(BONES.hips, _qp, _p.sub(C), rig.s);
    boneOf(rig, HEAD, _qh, _p);
    if (cap) _p.add(_v.set(0, cap.y - 0.118 * cap.s, cap.z - 0.004).multiplyScalar(rig.s).applyQuaternion(_qh));
    this.carry(BONES.head, _qh, _p.sub(C), cap ? cap.s * rig.s : 0);
    for (let i = 0; i < 2; i++) {
      boneOf(rig, FOREARM[i], _qh, _p);
      _qh.multiply(_qt.setFromAxisAngle(AZ, (i ? -1 : 1) * ARM_BIND));
      this.carry(i ? BONES.right : BONES.left, _qh, _p.add(_v.set(0, -WRIST * rig.s, 0).applyQuaternion(_qh)).sub(C), rig.s);
    }
  }

  /** Where the brake's handle is held (0 left, 1 right; once dressed), relative to C */
  grip(i, out) {
    const k = (i ? BONES.right : BONES.left) * 2, q = this.bones[k], p = this.bones[k + 1];
    const h = HANDLE(); return out.set(i ? h.x : -h.x, h.y + 0.01, 0.05).multiplyScalar(p.w).applyQuaternion(_qt.set(q.x, q.y, q.z, q.w)).add(p);
  }

  /** A bone's place relative to C (js/pedestrians.js): its quaternion, its joint, the scale */
  carry(bone, q, p, scale) { this.bones[bone * 2].set(q.x, q.y, q.z, q.w); this.bones[bone * 2 + 1].set(p.x, p.y, p.z, scale); }

  /** Far off (another camera than the pilot's own) the coarse cloth */
  detail(distance) {
    const far = distance > 170;
    if (far === !!this.isFar) return;
    this.isFar = far;
    this.canopy.geometry = far ? this.far : this.near;
    this.skip.value = far ? FAR.step : 1;
  }
  dispose() { this.near.dispose(); this.far.dispose(); }
}
