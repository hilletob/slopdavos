import * as THREE from 'three/webgpu';
import { attribute, mix } from 'three/tsl';
import { QUALITY } from './quality.js';
import { POSES, bakeFigure } from './mission-people.js';
import { bodies } from './character/baked.js';
import { mirrorsSurround, surroundNode, vehicleMaterial } from './surround-reflections.js';

// js/heli-shapes.js
// The helicopters of the WEF's week, as coloured pieces round their own origin (on the ground, the nose along +z): the
// air force's big transport helicopter, a business one and a light one, after pictures of the heliport by the Davosersee.
// js/event-wef-heliport.js stands them on their pads, js/missions-heliport.js flies them.
//   heliParts(kind, { hull, belly, stripe }, { still, crew, detail }) → { body: [{ geometry, hex, glow?, gloss }], glass: [geometry], blades: […], tail: […],
//   hub: [x, y, z], tailHub, size, reg: { text, spots } }
// `blades` and `tail` turn round the hubs (about y and about x) and lie round the origin. `glass`: the panes one sees through, for a
// transparent material of the caller's. `still`: the blades hang down as they do at rest, instead of coning up; `crew`: the two in the
// cockpit; `gloss`: the lacquered skin (heliSkin; the air force's paint is dull); `detail` false (the phone): dark panes painted on and nothing small.

const ease = (k) => k * k * (3 - 2 * k);
/** A hull through sections [z, half width, y below, y above, how square (2 round … 4)] */
function hull(sections) {
  const at = (z) => {
    let i = 1;
    while (i < sections.length - 1 && sections[i][0] < z) i++;
    const a = sections[i - 1], b = sections[i], k = ease(Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0]))));
    return a.map((v, j) => v + (b[j] - v) * k);
  };
  const point = (z, t, off = 0) => {
    const [, w, y0, y1, e] = at(z), c = Math.cos(t), s = Math.sin(t), p = 2 / e;
    return [Math.sign(c) * Math.abs(c) ** p * (w + off), (y0 + y1) / 2 + Math.sign(s) * Math.abs(s) ** p * ((y1 - y0) / 2 + off), z];
  };
  /** The skin from z0 to z1 over the angles t0 to t1 (0: the left side, a quarter turn: the roof) */
  const patch = (z0, z1, t0, t1, { off = 0, n = 20, m = 6 } = {}) => {
    const pos = [], idx = [];
    for (let i = 0; i <= n; i++) for (let k = 0; k <= m; k++) pos.push(...point(z0 + (z1 - z0) * i / n, t0 + (t1 - t0) * k / m, off));
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i * (m + 1) + k, b = a + m + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  };
  /** The skin like patch(), but open where `holes` [z0, z1, t0, t1] are: its lines run along their edges */
  const skin = (z0, z1, t0, t1, holes, n = 34, m = 12) => {
    const lines = (a, b, k, cuts) => { const v = Array.from({ length: k + 1 }, (_, i) => a + (b - a) * i / k).filter((q) => cuts.every((c) => Math.abs(c - q) > (b - a) / k * 0.35)); return [...v, ...cuts.filter((c) => c > a && c < b)].sort((p, q) => p - q); };
    const zs = lines(z0, z1, n, holes.flatMap((h) => [h[0], h[1]])), ts = lines(t0, t1, m, holes.flatMap((h) => [h[2], h[3]])), pos = [], idx = [], w = ts.length;
    for (const z of zs) for (const t of ts) pos.push(...point(z, t));
    for (let i = 0; i + 1 < zs.length; i++) for (let k = 0; k + 1 < w; k++) {
      const z = (zs[i] + zs[i + 1]) / 2, t = (ts[k] + ts[k + 1]) / 2;
      if (holes.some((h) => z > h[0] && z < h[1] && t > h[2] && t < h[3])) continue;
      const a = i * w + k, b = a + w; idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  };
  return { at, point, patch, skin, whole: (n = 30) => patch(sections[0][0], sections[sections.length - 1][0], 0, Math.PI * 2, { n, m: 18 }) };
}
const box = (w, h, d, x, y, z, { rx = 0, ry = 0, rz = 0 } = {}) => new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const rod = (a, b, r) => { const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), L = v.length(); return new THREE.CylinderGeometry(r, r, L, 8).translate(0, L / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.divideScalar(L))).translate(...a); };
const wheel = (x, z, r = 0.34) => new THREE.CylinderGeometry(r, r, 0.24, 14).rotateZ(Math.PI / 2).translate(x, r, z);
/** An upright plate of the outline [z, y] …, t thick, its middle at x */
function plate(outline, t, x = 0) {
  const s = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y)));
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2).rotateY(-Math.PI / 2).translate(x, 0, 0);
}

const GLASS = 0x141b22, DARK = 0x1c1f22, METAL = 0x8d9296, TAU = Math.PI * 2;
const TYPES = {
  // the air force's: 15.5 m of hull, wheels, four blades
  puma: {
    blades: 4, span: 7.8, chord: 0.56, hub: [0, 3.86, 1.1], tailHub: [-0.34, 4.35, -8.55], tailSpan: 1.5, size: { w: 2.6, h: 3.4, front: 7.2, back: -9.1 },
    sections: [[-8.7, 0.14, 2.2, 2.85, 2], [-7, 0.24, 1.75, 2.72, 2], [-3.9, 0.46, 1.1, 2.62, 2.2], [-2.3, 0.98, 0.62, 2.6, 2.8], [-1, 1.08, 0.5, 2.62, 3.4], [4, 1.08, 0.5, 2.62, 3.4], [5.4, 1, 0.52, 2.42, 2.8], [6.5, 0.74, 0.62, 1.78, 2.3], [7.05, 0.38, 0.8, 1.42, 2], [7.2, 0.04, 1, 1.2, 2]],
    engine: [[-2.4, 0.2, 2.4, 2.7, 2.4], [-1.4, 0.72, 2.4, 3.2, 2.6], [1.6, 0.8, 2.4, 3.42, 2.8], [3.2, 0.72, 2.4, 3.1, 2.6], [3.9, 0.3, 2.4, 2.7, 2.4]],
    glass: [[4.75, 6.25, 0.14, 1.15], [5.35, 6.6, 1.15, Math.PI - 1.15]], windows: [[-1.6, -0.9], [-0.5, 0.2], [0.6, 1.3], [1.7, 2.4], [2.8, 3.5]],
    fin: [[-8, 2.5], [-8.75, 4.9], [-9.1, 4.9], [-8.75, 2.45]], stab: [1.7, 0.55, -7.9, 3.1], wheels: true,
    seats: 5.05, doors: [[0.45, 2.55], [4.72, 5.36]], tip: 0xe9c21a, reg: [-5.2, 0.42]
  },
  // a business helicopter: 13 m, five blades, a smooth nose
  business: {
    blades: 5, span: 6.7, chord: 0.44, hub: [0, 3.5, 0.9], tailHub: [0.32, 3.75, -7.3], tailSpan: 1.25, size: { w: 2.4, h: 3.1, front: 6.2, back: -7.9 },
    sections: [[-7.4, 0.13, 1.95, 2.5, 2], [-5.6, 0.22, 1.6, 2.42, 2], [-3.2, 0.5, 1, 2.4, 2.2], [-1.8, 1.02, 0.5, 2.42, 2.8], [2.8, 1.08, 0.42, 2.42, 3], [4.2, 0.98, 0.44, 2.18, 2.6], [5.4, 0.66, 0.54, 1.5, 2.2], [6.1, 0.22, 0.72, 1.1, 2], [6.2, 0.03, 0.85, 0.95, 2]],
    engine: [[-2.6, 0.16, 2.2, 2.4, 2.4], [-1.4, 0.62, 2.2, 2.95, 2.6], [1.4, 0.7, 2.2, 3.08, 2.6], [2.9, 0.3, 2.2, 2.5, 2.4]],
    glass: [[3.3, 5.3, 0.1, 1.2], [3.9, 5.6, 1.2, Math.PI - 1.2]], windows: [[-1.1, -0.1], [0.2, 1.2], [1.6, 2.7]],
    fin: [[-6.6, 2.3], [-7.35, 4.35], [-7.8, 4.35], [-7.5, 2.2]], stab: [1.55, 0.5, -6.9, 2.55], wheels: true,
    seats: 3.85, doors: [[0.05, 1.45], [3.2, 4.15]], tip: 0xf0f1f0, reg: [-4.6, 0.36]
  },
  // a light one on skids
  light: {
    blades: 4, span: 5.2, chord: 0.32, hub: [0, 3.05, 0.5], tailHub: [0.24, 2.75, -5.9], tailSpan: 0.95, size: { w: 2, h: 2.8, front: 4.2, back: -6.3 },
    sections: [[-6, 0.1, 1.85, 2.2, 2], [-4, 0.17, 1.65, 2.2, 2], [-2.1, 0.42, 1.1, 2.25, 2.2], [-0.9, 0.8, 0.62, 2.3, 2.6], [1.4, 0.86, 0.55, 2.3, 2.6], [2.7, 0.78, 0.56, 1.95, 2.3], [3.7, 0.5, 0.64, 1.35, 2], [4.2, 0.04, 0.85, 1, 2]],
    engine: [[-1.7, 0.16, 2, 2.3, 2.4], [-0.8, 0.48, 2, 2.68, 2.6], [1, 0.52, 2, 2.72, 2.6], [1.8, 0.2, 2, 2.3, 2.4]],
    glass: [[1.55, 3.55, -0.35, 1.2], [2, 3.75, 1.2, Math.PI - 1.2]], windows: [[-0.6, 0.2], [0.45, 1.35]],
    fin: [[-5.3, 2.05], [-5.95, 3.6], [-6.25, 3.6], [-6, 1.5]], stab: [1.1, 0.35, -5.1, 2.05], wheels: false,
    seats: 1.95, doors: [[0.38, 1.44], [1.5, 2.5]], tip: 0xf0f1f0, reg: [-3.3, 0.28]
  }
};
export const heliSize = (kind) => TYPES[kind].size;

const HELMET = 0xe8e6df, SUIT = 0x4a5140, SEAT = 0x25282c, BELT = 0x8a8f94, SCREEN = 0x4fb3d9;

export function heliParts(kind, { hull: paint = 0x4b5239, belly = paint, stripe = null, cross = false, reg = null } = {}, { still = false, crew = !still, detail = !QUALITY.mobile } = {}) {
  const T = TYPES[kind], H = hull(T.sections), E = hull(T.engine), body = [], glass = [], z0 = T.sections[0][0], z1 = T.sections[T.sections.length - 1][0];
  const add = (geometry, hex, glow = 0) => body.push({ geometry, hex, glow, gloss: !cross && (hex === paint || hex === belly || hex === stripe) }), both = (fn) => { for (const s of [-1, 1]) fn(s); };
  // the panes: over the nose, beside the pilots, along the cabin; mirrored to the other side (0: the left, a half turn: the right)
  const panes = [];
  for (const [a, b, t0, t1] of T.glass) { panes.push([a, b, t0, t1]); if (t1 < 1.5) panes.push([a, b, Math.PI - t1, Math.PI - t0]); }
  for (const [a, b] of T.windows) panes.push([a, b, 0.2, 0.62], [a, b, Math.PI - 0.62, Math.PI - 0.2]);
  // (the windscreen in two halves about its middle post)
  const wide = panes.filter((p) => p[3] - p[2] > 0.8 && p[2] > 1), split = panes.flatMap((p) => (wide.includes(p) ? [[p[0], p[1], p[2], Math.PI / 2 - 0.035], [p[0], p[1], Math.PI / 2 + 0.035, p[3]]] : [p]));
  // (the ones low beside the pilots of the light one reach under the seam between hull and belly)
  const above = split.map((p) => [p[0], p[1], Math.max(p[2], -0.1), Math.min(p[3], Math.PI + 0.1)]);
  if (detail) add(H.skin(z0, z1, -0.12, Math.PI + 0.12, above, 40, 14), paint); else add(H.patch(z0, z1, -0.12, Math.PI + 0.12, { n: 34, m: 12 }), paint);
  add(H.patch(z0, z1, Math.PI + 0.12, TAU - 0.12, { n: 34, m: 10 }), belly);
  if (stripe !== null) for (const [a, b] of [[-0.16, 0.02], [Math.PI - 0.02, Math.PI + 0.16]]) add(H.patch(z0 + 0.4, z1 - 0.5, a, b, { off: 0.012, n: 34, m: 2 }), stripe);
  add(E.whole(16), paint);
  both((s) => add(new THREE.CylinderGeometry(0.17, 0.2, 0.7, 10, 1, true).rotateX(Math.PI / 2 - 0.2).translate(s * T.engine[1][1] * 0.72, T.engine[1][3] - 0.24, T.engine[1][0] - 0.1), DARK));
  if (!detail) for (const p of panes) add(H.patch(p[0], p[1], p[2], p[3], { off: 0.018, n: p[1] - p[0] > 1 ? 10 : 3, m: 4 }), GLASS);
  add(plate(T.fin, 0.16), paint);
  const [sw, sd, sz, sy] = T.stab; add(box(sw * 2, 0.07, sd, 0, sy, sz), paint);
  if (cross) { const f = T.fin, cz = (f[1][0] + f[2][0]) / 2 + 0.12, cy = f[1][1] - 0.75; add(box(0.19, 0.72, 0.4, 0, cy, cz), 0xc8161d); add(box(0.21, 0.36, 0.1, 0, cy, cz), 0xf4f4f2); add(box(0.21, 0.1, 0.3, 0, cy, cz), 0xf4f4f2); }
  const gearZ = z1 - 2.4, w = T.sections[4][1];
  if (T.wheels) {
    both((s) => { add(box(0.42, 0.5, 2, s * (w + 0.14), 0.85, -0.6), belly); add(rod([s * (w + 0.12), 0.8, -0.8], [s * (w + 0.12), 0.32, -0.8], 0.07), METAL); add(wheel(s * (w + 0.14), -0.8), DARK); add(wheel(s * 0.18, gearZ, 0.24), DARK); });
    add(rod([0, 0.7, gearZ], [0, 0.24, gearZ], 0.06), METAL);
  } else both((s) => { add(rod([s * 1, 0.07, -1.6], [s * 1, 0.07, 2.4], 0.05), DARK); add(rod([s * 1, 0.07, 2.4], [s * 1, 0.3, 2.85], 0.05), DARK); for (const z of [-0.7, 1.5]) add(rod([s * 1, 0.07, z], [s * 0.45, 0.7, z], 0.045), DARK); });
  add(new THREE.CylinderGeometry(0.13, 0.2, T.hub[1] - T.engine[2][3] + 0.35, 10).translate(T.hub[0], (T.hub[1] + T.engine[2][3] - 0.35) / 2, T.hub[2]), METAL);
  // the lamps: red on the left, green on the right, a white one at the tail, the red beacon
  add(new THREE.SphereGeometry(0.07, 8, 6).translate(sw, sy, sz), 0xff2a1f, 1.6); add(new THREE.SphereGeometry(0.07, 8, 6).translate(-sw, sy, sz), 0x25e070, 1.6); add(new THREE.SphereGeometry(0.09, 8, 6).translate(0, T.fin[1][1] + 0.05, T.fin[1][0] - 0.15), 0xff2a1f, 1.8);
  if (detail) {
    for (const p of split) glass.push(H.patch(p[0], p[1], p[2], p[3], { off: 0.004, n: p[1] - p[0] > 1 ? 10 : 3, m: 5 }));
    small({ T, H, E, add, both, split, paint, belly, z1, w, gearZ, crew });
  }
  const nose = H.at(z1 - 0.9); // (where the pitot tubes stick out: their covers)
  return { body, glass, pitot: [nose[1] * 0.62, nose[2] + 0.11, z1 - 0.4], ...rotors(T, still, detail), hub: T.hub, tailHub: T.tailHub, size: T.size, reg: reg && { text: reg, spots: letterSpots(T, H) } };
}

/** What one sees from near by */
const PILOT = { head: [0, 1.17, -0.06] };
let flying = null;
/** Whoever sits at the stick, the floor at 0 and the seat round z = 0, by colour: the scalp and the brow are under the helmet */
function pilot() {
  if (flying) return flying;
  const pose = { ...POSES.stand, hip: [0, 0.5, -0.1], hipR: [-0.1, 0, 0], spine: [0.08, 0, 0], head: [0.04, 0, 0], hands: [[0.05, 0.52, 0.32], [-0.06, 0.55, 0.32]], elbows: [[0.8, -0.6, -0.3], [-0.8, -0.6, -0.3]], feet: [[0.13, 0.1, 0.42], [-0.13, 0.1, 0.42]], feetR: [[-0.15, 0.1, 0], [-0.15, -0.1, 0]], knees: [[0.2, 1, 0.5], [-0.2, 1, 0.5]] };
  const f = bakeFigure('own', pose, { low: true }), by = new Map(), hex = [SUIT, SUIT, HELMET, 0xd3a184, 0x1a1c20, 0x9a9da3, 0x15181c];
  let top = 0; for (let i = 0; i < f.count; i++) if (f.role[i] === 3 || f.role[i] === 4) top = Math.max(top, f.position[i * 3 + 1]);
  let z = 0, n = 0; for (let i = 0; i < f.count; i++) if (f.position[i * 3 + 1] > top - 0.18) { z += f.position[i * 3 + 2]; n++; }
  PILOT.head = [0, top - 0.115, z / n];
  for (let i = 0; i < f.count; i += 3) {
    const c = hex[f.role[i]], y = Math.min(f.position[i * 3 + 1], f.position[i * 3 + 4], f.position[i * 3 + 7]);
    if (y > PILOT.head[1] + 0.03) continue;
    if (!by.has(c)) by.set(c, [[], []]);
    by.get(c)[0].push(...f.position.slice(i * 3, i * 3 + 9)); by.get(c)[1].push(...f.normal.slice(i * 3, i * 3 + 9));
  }
  return flying = [...by].map(([c, [pos, nor]]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return [c, g]; });
}
function small({ T, H, E, add, both, split, paint, belly, z1, w, gearZ, crew }) {
  const line = 0.022, seam = (z, t0, t1) => add(H.patch(z - line / 2, z + line / 2, t0, t1, { off: 0.007, n: 1, m: 8 }), DARK), rail = (a, b, t, hex = DARK, thick = 0.016) => add(H.patch(a, b, t - thick, t + thick, { off: 0.008, n: 10, m: 1 }), hex);
  // the frames round the panes: a dark rubber
  for (const [a, b, t0, t1] of split) { for (const z of [a, b]) add(H.patch(z - 0.02, z + 0.02, t0, t1, { off: 0.01, n: 1, m: 5 }), DARK); for (const t of [t0, t1]) add(H.patch(a, b, t - 0.018, t + 0.018, { off: 0.01, n: b - a > 1 ? 10 : 3, m: 1 }), DARK); }
  // the doors: the cabin's slides back on its rail, the crew's is hinged; a handle on each
  T.doors.forEach(([a, b], k) => { for (const right of [false, true]) {
    const t = (q) => (right ? Math.PI - q : q), lo = -0.62, hi = k ? 1.0 : 0.74;
    seam(a, Math.min(t(lo), t(hi)), Math.max(t(lo), t(hi))); seam(b, Math.min(t(lo), t(hi)), Math.max(t(lo), t(hi)));
    rail(a, b, t(lo)); rail(a, b, t(hi));
    if (!k) rail(a - (b - a) * 0.95, b, t(hi + 0.05), METAL, 0.012);
    const p = H.point(k ? a + 0.12 : b - 0.16, t(-0.02), 0.03); add(box(0.04, 0.05, 0.16, p[0], p[1], p[2]), k ? DARK : METAL);
    const st = H.point((a + b) / 2, t(-0.95), 0.04); add(box(0.2, 0.035, Math.min(0.6, b - a), st[0], st[1] - 0.05, st[2]), DARK);
  } });
  // the cockpit and the cabin: a floor, a wall behind the crew, the panel with its screens under its cowl, seats, whoever flies
  const zs = T.seats, S = H.at(zs), y = S[2] + 0.26, front = zs + (z1 - zs) * 0.4, F = H.at(front), back = T.sections[T.sections.length - 6]?.[0] ?? -1.4, cab = Math.max(back, -2);
  add(box(S[1] * 1.72, 0.05, front - cab, 0, y - 0.04, (front + cab) / 2), 0x34373a);
  add(box(F[1] * 1.5, 0.3, 0.16, 0, y + 0.52, front, { rx: -0.25 }), 0x1a1c1e); add(box(F[1] * 1.6, 0.04, 0.34, 0, y + 0.7, front - 0.02), 0x15171a);
  for (const x of [-0.62, -0.22, 0.22, 0.62]) add(box(F[1] * 0.3, 0.19, 0.01, x * F[1], y + 0.53, front - 0.1, { rx: -0.25 }), SCREEN, 1.2);
  add(box(0.24, 0.5, 0.7, 0, y + 0.1, front - 0.45), 0x1f2225);
  both((s) => {
    const x = s * S[1] * 0.46;
    add(box(0.46, 0.12, 0.46, x, y + 0.34, zs), SEAT); add(box(0.46, 0.66, 0.1, x, y + 0.7, zs - 0.26, { rx: -0.14 }), SEAT); add(box(0.24, 0.18, 0.09, x, y + 1.1, zs - 0.34), SEAT);
    add(rod([x, y + 0.02, zs + 0.42], [x, y + 0.5, zs + 0.36], 0.018), DARK); // (the stick between the knees)
    if (!crew) return;
    // (the harness over them, the helmet with its visor: as before; the body is one of js/character/)
    if (bodies()) {
      pilot().forEach(([hex, g]) => add(g.clone().translate(x, y - 0.01, zs), hex));
      add(new THREE.SphereGeometry(0.145, 12, 9).scale(0.95, 0.95, 1.05).translate(x, y + PILOT.head[1] + 0.03, zs + PILOT.head[2] - 0.01), HELMET); add(box(0.2, 0.075, 0.05, x, y + PILOT.head[1] + 0.03, zs + PILOT.head[2] + 0.12), 0x15181c);
      for (const a of [-0.075, 0.075]) add(box(0.035, 0.4, 0.012, x + a, y + 0.76, zs + 0.05, { rx: 0.05 }), BELT);
      return;
    }
    add(new THREE.CapsuleGeometry(0.17, 0.3, 4, 10).scale(1.15, 1, 0.8).translate(x, y + 0.72, zs - 0.1), SUIT);
    add(new THREE.SphereGeometry(0.145, 12, 9).translate(x, y + 1.17, zs - 0.06), HELMET); add(box(0.2, 0.08, 0.05, x, y + 1.18, zs + 0.075), 0x15181c);
    both((a) => { add(rod([x + a * 0.2, y + 0.88, zs - 0.08], [x + a * 0.23, y + 0.56, zs + 0.1], 0.055), SUIT); add(rod([x + a * 0.23, y + 0.56, zs + 0.1], [x + a * 0.05, y + 0.5, zs + 0.34], 0.045), SUIT); add(rod([x + a * 0.1, y + 0.44, zs], [x + a * 0.13, y + 0.42, zs + 0.42], 0.08), SUIT); });
    for (const a of [-0.07, 0.07]) add(box(0.035, 0.42, 0.012, x + a, y + 0.72, zs + 0.055, { rx: 0.05 }), BELT);
  });
  for (let z = zs - 1.1; z > cab + 0.4; z -= 1.05) both((s) => { add(box(0.44, 0.12, 0.42, s * w * 0.5, y + 0.32, z), 0x6b5a46); add(box(0.44, 0.58, 0.09, s * w * 0.5, y + 0.64, z - 0.24, { rx: -0.12 }), 0x6b5a46); });
  // the engines: the intakes' mouths with their rings, the grilles, the exhausts dark within
  const [ez, ew, ey0, ey1] = T.engine[T.engine.length - 2], [az, aw, , ay1] = T.engine[1];
  both((s) => {
    const x = s * ew * 0.5, iy = ey0 + (ey1 - ey0) * 0.62;
    add(new THREE.TorusGeometry(0.17, 0.035, 8, 18).translate(x, iy, ez + 0.3), METAL); add(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 18).rotateX(Math.PI / 2).translate(x, iy, ez + 0.29), 0x08090a); add(new THREE.ConeGeometry(0.06, 0.12, 10).rotateX(Math.PI / 2).translate(x, iy, ez + 0.35), METAL);
    for (let k = 0; k < 5; k++) { const p = E.point(T.engine[2][0] - 0.35 - k * 0.14, s > 0 ? 0.35 : Math.PI - 0.35, 0.012); add(box(0.02, 0.2, 0.07, p[0], p[1], p[2], { rz: s * 0.25 }), DARK); }
    add(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 12).rotateX(Math.PI / 2 - 0.2).translate(s * aw * 0.72, ay1 - 0.26, az - 0.2), 0x050505);
    add(new THREE.TorusGeometry(0.19, 0.022, 6, 16).rotateX(-0.2).translate(s * aw * 0.72, ay1 - 0.31, az - 0.44), 0x6e6259);
  });
  // the nose: the wipers, the two pitot tubes, the landing light in its ball, the wire cutters
  const N = H.at(z1 - 0.9), mid = split.find((p) => p[2] > 1 && p[3] < Math.PI / 2 + 0.01);
  if (mid) both((s) => { const a = H.point(mid[1] - 0.05, Math.PI / 2 - s * 0.16, 0.03), b = H.point(mid[0] + (mid[1] - mid[0]) * 0.45, Math.PI / 2 - s * 0.42, 0.035); add(rod(a, b, 0.012), DARK); });
  both((s) => { add(rod([s * N[1] * 0.62, N[2] + 0.12, z1 - 0.75], [s * N[1] * 0.62, N[2] + 0.1, z1 - 0.2], 0.018), METAL); add(rod([s * N[1] * 0.62, N[2] + 0.24, z1 - 0.8], [s * N[1] * 0.62, N[2] + 0.12, z1 - 0.75], 0.022), belly); });
  add(new THREE.SphereGeometry(0.15, 12, 9).translate(0, N[2] - 0.08, z1 - 1.2), 0x2a2d30); add(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 14).rotateX(Math.PI / 2 - 0.35).translate(0, N[2] - 0.11, z1 - 1.07), 0xfff4da, 1.7);
  // the aerials: blades on the boom and the belly, a wire on its stand-offs along the right side
  const boom = (z) => H.at(z), t0 = T.sections[1][0], t1 = T.sections[2][0];
  for (const f of [0.3, 0.75]) { const z = t0 + (t1 - t0) * f, b = boom(z); add(box(0.025, 0.24, 0.16, 0, b[3] + 0.1, z, { rx: -0.35 }), 0xd9d6cc); }
  add(box(0.025, 0.2, 0.14, 0, H.at(0)[2] - 0.08, 0.9, { rx: 0.35 }), 0xd9d6cc); add(new THREE.CylinderGeometry(0.09, 0.1, 0.04, 12).translate(0, H.at(T.sections[4][0])[3] + 0.02, T.sections[4][0] - 0.2), 0xe6e4dc);
  const wire = [0, 0.33, 0.66, 1].map((f) => H.point(t0 + (t1 - t0) * f, Math.PI - 0.1, 0.12)); wire.forEach((p, i) => { add(rod(H.point(p[2], Math.PI - 0.1, 0), p, 0.01), DARK); if (i) add(rod(wire[i - 1], p, 0.008), DARK); });
  // the tail: its rotor's gearbox, the skid under the fin, the fairing of the shaft along the boom, the static wicks
  const [tx, ty, tz] = T.tailHub, top = boom(t0);
  add(new THREE.SphereGeometry(0.17, 10, 8).scale(1.3, 1, 1.5).translate(tx * 0.45, ty, tz), paint); add(rod([0, ty, tz], [tx, ty, tz], 0.05), METAL);
  add(rod([0, top[2], t0], [0, top[2] - 0.42, t0 - 0.75], 0.03), DARK); add(rod([0, boom(t1)[3] + 0.02, t1], [0, top[3] + 0.05, t0], 0.065), paint);
  both((s) => { for (const q of [0.6, 0.85]) add(rod([s * T.stab[0] * q, T.stab[3], T.stab[2] - T.stab[1] / 2], [s * T.stab[0] * q, T.stab[3], T.stab[2] - T.stab[1] / 2 - 0.12], 0.006), DARK); add(box(0.05, 0.42, 0.5, s * T.stab[0], T.stab[3] + 0.06, T.stab[2]), paint); });
  // the legs: rims and struts, or the step along the skids
  if (T.wheels) {
    both((s) => { for (const [x, z, r] of [[s * (w + 0.27), -0.8, 0.17], [s * 0.31, gearZ, 0.12]]) add(new THREE.CylinderGeometry(r, r, 0.02, 14).rotateZ(Math.PI / 2).translate(x, r === 0.17 ? 0.34 : 0.24, z), 0xb9bdc0); add(rod([s * (w + 0.12), 0.86, -0.35], [s * (w + 0.12), 0.4, -0.72], 0.035), METAL); });
    add(rod([0, 0.72, gearZ - 0.45], [0, 0.34, gearZ - 0.03], 0.03), METAL);
  } else both((s) => { add(box(0.18, 0.025, 1.3, s * 0.94, 0.42, 0.7), DARK); for (const z of [0.15, 1.25]) add(rod([s * 0.96, 0.08, z], [s * 0.94, 0.42, z], 0.02), DARK); for (const z of [-0.9, 1.9]) add(box(0.09, 0.02, 0.3, s * 1, 0.012, z), METAL); });
}

/** The rotors: `blades` round the mast, `tail` round its shaft. Every blade in pieces, so that it hangs or cones; its tip in colour */
function rotors(T, still, detail) {
  const blades = [{ geometry: new THREE.CylinderGeometry(0.24, 0.3, 0.26, 12), hex: METAL, glow: 0 }], tail = [], N = detail ? 6 : 2, put = (geometry, hex) => blades.push({ geometry, hex, glow: 0 });
  if (detail) { put(new THREE.SphereGeometry(0.2, 12, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.6, 1).translate(0, 0.14, 0), 0x3a3d40); put(new THREE.CylinderGeometry(0.34, 0.34, 0.035, 16).translate(0, -0.36, 0), 0x6e7377); }
  // (how high a blade stands `f` along itself: hanging at rest, up a little under load)
  const lift = (f) => (still ? -0.075 * T.span * f * f : 0.03 * T.span * f * (1.3 - 0.3 * f)), root = 0.55;
  for (let i = 0; i < T.blades; i++) {
    const a = i / T.blades * TAU + 0.4;
    if (detail) {
      put(new THREE.CylinderGeometry(0.075, 0.09, 0.5, 10).rotateX(Math.PI / 2).translate(0, 0, 0.42).rotateY(a), METAL); put(box(0.2, 0.09, 0.16, 0, 0, 0.62).rotateY(a), 0x55595d);
      put(rod([0.13, -0.36, 0.3], [0.13, -0.02, 0.36], 0.016).rotateY(a), 0xb9bdc0);
    }
    for (let k = 0; k < N; k++) {
      const f0 = k / N, f1 = (k + 1) / N, y0 = lift(f0), y1 = lift(f1), r0 = root + (T.span - root) * f0, r1 = root + (T.span - root) * f1, L = Math.hypot(r1 - r0, y1 - y0), tip = detail && k === N - 1;
      put(new THREE.BoxGeometry(T.chord * (k || !detail ? 1 : 0.7), 0.045, L + 0.01).rotateX(-Math.atan2(y1 - y0, r1 - r0)).translate(0, (y0 + y1) / 2, (r0 + r1) / 2).rotateY(a), k % 2 ? 0x2b2e31 : 0x27292c);
      if (tip) put(new THREE.BoxGeometry(T.chord + 0.006, 0.05, 0.3).rotateX(-Math.atan2(y1 - y0, r1 - r0)).translate(0, y1 - (y1 - y0) * 0.12, r1 - 0.2).rotateY(a), T.tip);
    }
  }
  for (let i = 0; i < 4; i++) {
    const r = i * Math.PI / 2 + 0.3, piece = (len, at, hex) => tail.push({ geometry: new THREE.BoxGeometry(0.04, len, 0.2).translate(0, at, 0).rotateX(r), hex, glow: 0 });
    if (!detail) { piece(T.tailSpan, T.tailSpan / 2, 0x2b2e31); continue; }
    piece(T.tailSpan * 0.72, T.tailSpan * 0.36, 0x2b2e31); piece(T.tailSpan * 0.14, T.tailSpan * 0.79, 0xf0f1f0); piece(T.tailSpan * 0.14, T.tailSpan * 0.93, 0xc8161d);
  }
  if (detail) tail.push({ geometry: new THREE.CylinderGeometry(0.1, 0.12, 0.2, 10).rotateZ(Math.PI / 2), hex: METAL, glow: 0 });
  return { blades, tail };
}
/** Where the registration stands: on either side of the boom: [{ x, y, z, yaw, w, h }] */
function letterSpots(T, H) {
  // (clear of the boom where it is widest under them)
  const [z, h] = T.reg, S = H.at(z), w = h * 4.2, out = Math.max(H.at(z - w / 2)[1], H.at(z + w / 2)[1]);
  return [1, -1].map((s) => ({ x: s * (out + 0.015), y: (S[2] + S[3]) / 2 + 0.03, z, yaw: s * Math.PI / 2, w, h }));
}
export const PAINTS = {
  army: ['puma', { hull: 0x4b5239, belly: 0x444a34, cross: true, reg: 'T-324' }], silver: ['business', { hull: 0xe3e6e8, belly: 0xd2d6d9, stripe: 0x15181c, reg: 'HB-XWE' }], night: ['business', { hull: 0x1c2b4a, belly: 0x162239, stripe: 0xb8bec4, reg: 'HB-XNT' }],
  green: ['light', { hull: 0x1f3d2e, belly: 0xe4dcc4, stripe: 0xc9a24a, reg: 'HB-ZGR' }], red: ['light', { hull: 0xb9252b, belly: 0xf0f1f0, stripe: 0xf0f1f0, reg: 'HB-ZRT' }], black: ['business', { hull: 0x17191d, belly: 0x101215, stripe: 0x9b8653, reg: 'HB-XBK' }]
};

/** The glazing one looks through, for all of them */
let pane = null;
export const heliGlass = () => (pane ??= mirrorsSurround(vehicleMaterial({ color: 0x22323d, roughness: 0.04, metalness: 0.25, transparent: true, opacity: 0.36, side: THREE.DoubleSide, depthWrite: false }), { outside: true }));
/** The body's colours in one mesh; where the vehicles mirror what is about them, with the skin's `gloss` a vertex (heliSkin) */
export function heliBody(body, merged) {
  const g = merged(body);
  if (surroundNode()) {
    const a = new Float32Array(g.attributes.position.count); let i = 0;
    for (const { geometry, gloss } of body) { const n = geometry.index?.count ?? geometry.attributes.position.count; if (gloss) a.fill(1, i, i + n); i += n; }
    g.setAttribute('gloss', new THREE.BufferAttribute(a, 1));
  }
  return g;
}
const skins = {};
/** The body's material, for all of them. `whole`: every piece of it is the lacquered skin (js/event-wef-heliport.js), no `gloss` a vertex */
export function heliSkin(whole = false) {
  if (skins[whole]) return skins[whole];
  const m = vehicleMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15, side: THREE.DoubleSide });
  if (surroundNode()) { if (whole) m.roughness = 0.25; else m.roughnessNode = mix(0.5, 0.25, attribute('gloss', 'float')); }
  return (skins[whole] = mirrorsSurround(m, { outside: true, gloss: 1.9 }));
}
/** Light letters on a dark hull, dark ones on a light one */
export const letterColour = (hex) => ((((hex >> 16) & 255) * 0.3 + ((hex >> 8) & 255) * 0.59 + (hex & 255) * 0.11) > 120 ? '#15181c' : '#e9e7df');
