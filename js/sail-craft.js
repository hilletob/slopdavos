import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, fract, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
import { POSES, bakeFigure, between } from './mission-people.js';
import { painted } from './missions-props.js';

// js/sail-craft.js
// The windsurf board, the small dinghy (a Laser's size, as the sailing club has them) and the boats at the wall, built from numbers;
// their sails, a grid of a few dozen points that bellies to leeward, flutters when it is let fly and hangs when the boat lies on its
// side; the bodies of the others out there, baked into their hulls; the white water a hull leaves behind. js/lake-sport.js sails them.
//
// A craft's frame: +z the bow, +x to the left, y 0 the water.

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clean = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; };
const box = (w, h, l, hex, x, y, z, rx = 0, ry = 0, rz = 0) => clean(painted(new THREE.BoxGeometry(w, h, l).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), hex));
const rod = (a, b, r, hex, seg = 6) => {
  const d = V(...b).sub(V(...a)), L = d.length(), g = new THREE.CylinderGeometry(r, r, L, seg, 1).translate(0, L / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.divideScalar(L)));
  return clean(painted(g.translate(...a), hex));
};
/** A hull through its cross sections: stations [{ z, half, deck, keel }] from the stern to the bow, the deck closed */
function loft(stations, hex, deckHex) {
  const M = 9, side = [], deck = [], tri = (out, a, b, c) => out.push(...a, ...b, ...c);
  const at = (s, k) => { const a = (k / (M - 1)) * Math.PI, x = Math.cos(a), y = Math.sin(a); return [s.half * Math.sign(x) * Math.abs(x) ** 0.7, s.deck + (s.keel - s.deck) * y ** 0.75, s.z]; };
  for (let i = 0; i + 1 < stations.length; i++) {
    const p = stations[i], q = stations[i + 1];
    for (let k = 0; k + 1 < M; k++) { const a = at(p, k), b = at(p, k + 1), c = at(q, k + 1), d = at(q, k); tri(side, a, d, c); tri(side, a, c, b); }
    const a = [p.half, p.deck, p.z], b = [-p.half, p.deck, p.z], c = [-q.half, q.deck, q.z], d = [q.half, q.deck, q.z];
    tri(deck, a, b, c); tri(deck, a, c, d);
  }
  const s = stations[0];
  for (let k = 0; k + 1 < M; k++) tri(side, at(s, k), at(s, k + 1), [0, s.deck, s.z]);
  return [[side, hex], [deck, deckHex]].map(([pos, colour]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return clean(painted(g, colour)); });
}

/** An arch across the deck (a foot strap, a grip): `half` its width, `h` how high */
const arch = (half, h, r, hex, x, y, z, ry = 0) => clean(painted(new THREE.TorusGeometry(half, r, 5, 8, Math.PI).scale(1, h / half, 1).rotateY(ry).translate(x, y, z), hex));
const ALU = 0xc9ced2, CARBON = 0x1b1d21, WHITE = 0xf4f5f2, DARK = 0x24282d;
const HULLS = {
  windsurf(colour) {
    const st = [[-1.3, 0.22, 0.1, 0.02], [-1, 0.3, 0.1, 0.01], [-0.4, 0.36, 0.11, 0], [0.3, 0.35, 0.11, 0], [0.9, 0.26, 0.13, 0.03], [1.2, 0.14, 0.17, 0.09], [1.33, 0.03, 0.2, 0.17]].map(([z, half, deck, keel]) => ({ z, half, deck, keel }));
    return [...loft(st, WHITE, colour), box(0.42, 0.006, 1.25, 0xd9dcd8, 0, 0.114, -0.45), box(0.016, 0.34, 0.16, DARK, 0, -0.17, -1.12), box(0.05, 0.05, 0.05, DARK, 0.17, 0.13, -0.72), box(0.05, 0.05, 0.05, DARK, -0.17, 0.13, -0.72),
      // (the foot straps, the mast's rail and foot, the slot of the daggerboard, a stripe on the nose)
      arch(0.085, 0.075, 0.017, DARK, 0.17, 0.115, -0.74, 0.5), arch(0.085, 0.075, 0.017, DARK, -0.17, 0.115, -0.74, -0.5), arch(0.085, 0.075, 0.017, DARK, 0, 0.115, -1.04), box(0.05, 0.012, 0.5, DARK, 0, 0.117, 0.12), rod([0, 0.11, 0.12], [0, 0.2, 0.12], 0.035, DARK, 8), box(0.02, 0.01, 0.4, DARK, 0, 0.118, -0.28), box(0.36, 0.006, 0.07, WHITE, 0, 0.137, 0.86)];
  },
  dinghy(colour) {
    const st = [[-2.1, 0.52, 0.34, 0.02], [-1.4, 0.64, 0.33, -0.04], [-0.4, 0.69, 0.33, -0.08], [0.5, 0.62, 0.35, -0.08], [1.3, 0.42, 0.38, -0.03], [1.85, 0.18, 0.42, 0.08], [2.1, 0.02, 0.45, 0.3]].map(([z, half, deck, keel]) => ({ z, half, deck, keel }));
    return [...loft(st, WHITE, colour), box(0.62, 0.012, 1.5, 0x8d9499, 0, 0.345, -0.85), box(0.05, 0.07, 1.6, WHITE, 0.33, 0.36, -0.85), box(0.05, 0.07, 1.6, WHITE, -0.33, 0.36, -0.85), box(0.05, 0.4, 0.34, 0xe8e6da, 0, 0.42, 0.15), box(0.03, 0.8, 0.3, 0xe8e6da, 0, -0.42, 0.15),
      // (the traveller across the stern, the coaming, a cleat, the grips on the side decks, the bow's eye)
      rod([-0.42, 0.42, -1.86], [0.42, 0.42, -1.86], 0.012, DARK), box(0.7, 0.06, 0.04, WHITE, 0, 0.37, -0.09), box(0.08, 0.05, 0.05, DARK, 0, 0.38, -0.2), box(0.16, 0.008, 1.3, 0xc9cfcf, 0.49, 0.345, -0.8), box(0.16, 0.008, 1.3, 0xc9cfcf, -0.49, 0.345, -0.8), arch(0.04, 0.04, 0.01, ALU, 0, 0.43, 1.9),
      box(0.03, 0.85, 0.24, 0xe8e6da, 0, -0.05, -2.2), rod([0, 0.5, -2.15], [0, 0.55, -1.15], 0.017, ALU)];
  },
  keel(colour) { // (a small day boat, only ever at the wall)
    const st = [[-2.8, 0.7, 0.62, 0.05], [-1.5, 0.98, 0.62, -0.15], [0, 1.05, 0.66, -0.2], [1.4, 0.75, 0.72, -0.12], [2.4, 0.3, 0.8, 0.1], [2.85, 0.03, 0.85, 0.6]].map(([z, half, deck, keel]) => ({ z, half, deck, keel }));
    return [...loft(st, WHITE, 0xe9e7de), box(1.3, 0.34, 1.7, colour, 0, 0.82, 0.55), box(1.2, 0.02, 1.7, 0x9a7a52, 0, 0.64, -1.5), rod([0, 0.7, 0.4], [0, 8, 0.4], 0.05, ALU, 8), rod([0, 1.45, 0.3], [0, 1.5, -2.5], 0.045, ALU), rod([0, 1.58, 0.2], [0, 1.6, -2.4], 0.11, 0x2f5f94, 8), rod([0, 0.86, 2.7], [0, 7.6, 0.45], 0.008, ALU, 4)];
  }
};
/** What stands on the hull and turns with the sail: the mast at the pivot, the boom aft */
const RIGS = {
  windsurf: { z: 0.12, y: 0.13, foot: 0.32, head: 4.35, chord: 1.95, top: 0.3, round: 0.32, clew: 1.32, rake: 0.1, parts: () => [rod([0, 0, 0], [0, 4.4, 0.02], 0.022, CARBON, 8), rod([0, 1.36, 0.05], [0.24, 1.36, -0.75], 0.016, DARK), rod([0.24, 1.36, -0.75], [0, 1.34, -2.02], 0.016, DARK), rod([0, 1.36, 0.05], [-0.24, 1.36, -0.75], 0.016, DARK), rod([-0.24, 1.36, -0.75], [0, 1.34, -2.02], 0.016, DARK), rod([0, 1.32, 0.06], [0, 0.06, 0.1], 0.012, 0xe8641e, 5), arch(0.13, -0.2, 0.007, 0xe2c02c, 0.25, 1.35, -0.8, Math.PI / 2), arch(0.13, -0.2, 0.007, 0xe2c02c, -0.25, 1.35, -0.8, Math.PI / 2)] },
  dinghy: { z: 1.1, y: 0.42, foot: 0.62, head: 5.9, chord: 2.62, top: 0.16, round: 0.3, clew: 0.66, rake: 0.05, parts: () => [rod([0, -0.1, 0], [0, 6, 0], 0.03, ALU, 8), rod([0, 0.58, 0], [0, 0.62, -2.72], 0.027, ALU, 8), rod([0, 0.12, 0], [0, 0.58, -0.7], 0.012, ALU), rod([0, 6, 0], [0, 6.35, 0], 0.006, DARK, 4), box(0.008, 0.09, 0.26, 0xd8342c, 0, 6.29, -0.13), box(0.05, 0.09, 0.07, DARK, 0, 0.55, -2.5)] }
};
/** Where the dinghy's helm begins: the tiller's end, the sheet's block in the cockpit */
export const TILLER = new THREE.Vector3(0, 0.55, -1.15), BLOCK = new THREE.Vector3(0, 0.4, -0.2);
const NU = 7, NV = 9; // (the sail's points: along the chord, up the mast)

/** The sail's colours over u (luff 0 … leech 1) and v (foot 0 … head 1) */
const LOOKS = {
  yellow: (u, v) => (v < 0.34 && u > 0.12 + v * 1.7 ? 0xe22f63 : v > 0.3 && v < 0.52 && u < 0.62 ? 0xbfd4d8 : v > 0.86 ? 0xf5f2e4 : 0xe2e22c), // (as the surf school's in the pictures)
  blue: (u, v) => (v > 0.3 && v < 0.54 && u < 0.6 ? 0xc3d6da : v > 0.66 && v < 0.78 ? 0xf2f4f2 : v < 0.2 ? 0xf2f4f2 : 0x1c6fb8),
  orange: (u, v) => (v > 0.3 && v < 0.54 && u < 0.6 ? 0xc3d6da : v > 0.6 ? 0xf08a1c : 0xf4f2ea),
  white: (u, v) => (v > 0.14 && v < 0.24 && u > 0.24 && u < 0.6 ? 0xb9cdd4 : 0xf5f5f1)
};
const _c = new THREE.Color();
/** A sail for `kind`: { mesh, set({ belly: -1 … 1 (+ to the left), luff: 0 … 1, t, wet }) } */
export function buildSail(kind, look, material) {
  const R = RIGS[kind], n = NU * NV, pos = new Float32Array(n * 3), colour = new Float32Array(n * 3), index = [], g = new THREE.BufferGeometry();
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { _c.setHex(LOOKS[look](i / (NU - 1), j / (NV - 1))); colour.set([_c.r, _c.g, _c.b], (j * NU + i) * 3); }
  for (let j = 0; j + 1 < NV; j++) for (let i = 0; i + 1 < NU; i++) { const a = j * NU + i; index.push(a, a + 1, a + NU, a + 1, a + NU + 1, a + NU); }
  g.setIndex(index); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  g.setAttribute('aSail', new THREE.Float32BufferAttribute(Array.from({ length: n * 2 }, (_, i) => (i % 2 ? Math.floor((i >> 1) / NU) / (NV - 1) : ((i >> 1) % NU) / (NU - 1))), 2));
  const mesh = new THREE.Mesh(g, material);
  mesh.name = `Sail ${kind}`; mesh.castShadow = true; mesh.frustumCulled = false;
  const set = ({ belly = 0, luff = 0, t = 0 }) => {
    for (let j = 0, o = 0; j < NV; j++) {
      const v = j / (NV - 1), full = Math.sin(Math.PI * Math.min(1, 0.22 + v * 0.8));
      const c = R.chord * (1 - v) + R.top * v + R.round * Math.sin(v * Math.PI), y0 = R.foot + (R.head - R.foot) * v;
      for (let i = 0; i < NU; i++, o += 3) {
        const u = i / (NU - 1), arc = 4 * u * (1 - u) * (1.25 - 0.5 * u), flap = luff * (0.05 + 0.2 * u) * Math.sin(t * 13 - u * 5 + v * 4) * (1 - 0.5 * v);
        pos[o] = belly * full * arc * c * 0.115 + flap - belly * u * v * 0.16 * c; // (it twists off towards the head)
        pos[o + 1] = y0 + (R.clew - R.foot) * u * (1 - v) ** 2; pos[o + 2] = -c * u - 0.015;
      }
    }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals();
  };
  set({ belly: 0.4 }); g.computeBoundingSphere();
  return { mesh, set };
}

// --- The bodies ----------------------------------------------------------------------------------------------------------------------
const FEET = [[0, 0.1, 0], [0, -0.1, 0]];
/** On the board, facing the sail: knees soft, the hips out to windward (behind) by `out` */
export function surferPose(out, crouch = 0) {
  return { ...POSES.stand, hip: [0, 0.86 - 0.16 * out - 0.2 * crouch, -0.12 - 0.42 * out], hipR: [0.12 - 0.42 * out + 0.4 * crouch, 0, 0], spine: [0.12 - 0.2 * out + 0.2 * crouch, 0, 0], head: [-0.05 + 0.3 * out, 0.45, 0],
    hands: [[0.3, 1.32, 0.42], [-0.3, 1.32, 0.42]], elbows: [[0.4, -1, 0], [-0.4, -1, 0]], feet: [[0.3, 0.09, 0.02], [-0.3, 0.09, -0.02]], feetR: FEET, knees: [[0.3, 0, 1], [-0.3, 0, 1]] };
}
/** On the dinghy's side deck, the feet under the straps, facing the sail: upright (0) … right out over the water (1) */
export function sailorPose(out) {
  return { ...POSES.stand, hip: [0, 0.44, -0.42 - 0.22 * out], hipR: [-0.1 - 0.75 * out, 0, 0], spine: [0.28 - 0.12 * out, 0, 0], head: [-0.05 + 0.5 * out, 0.35, 0],
    hands: [[0.27, 0.68, -0.06 - 0.2 * out], [-0.24, 0.72, -0.04 - 0.2 * out]], elbows: [[0.5, -0.6, -0.4], [-0.5, -0.6, -0.4]], feet: [[0.12, 0.42, 0.3 - 0.1 * out], [-0.12, 0.42, 0.3 - 0.1 * out]], feetR: [[-0.2, 0.1, 0], [-0.2, -0.1, 0]], knees: [[0.1, 1, 0.3], [-0.1, 1, 0.3]] };
}
const WET = { ...POSES.stand, hands: [[0.38, 1.28, 0.34], [-0.38, 1.28, 0.34]], elbows: [[0.8, -0.4, 0], [-0.8, -0.4, 0]] };
/** In the water beside the hull, holding on to it; `up`: climbing back */
export const swimmerPose = (up = 0) => (up > 0 ? between(WET, POSES.stoop, up) : WET);

/** Somebody baked at (0, 0, 0) facing `yaw`: a geometry in colours { suit, vest, hair, skin } */
export function bakedBody(pose, { suit = 0x1c1f24, vest = 0xd8342c, skin = 0xd9a98a, accent = 0x2a2f36 } = {}, yaw = 0) {
  const f = bakeFigure('evSummer', pose, { yaw, detail: 0, low: true }), g = new THREE.BufferGeometry(), n = f.count, colour = new Float32Array(n * 3), by = [vest, suit, accent, skin, 0x15171a, 0xa9b0b8, 0x111111].map((h) => new THREE.Color(h));
  g.setAttribute('position', new THREE.Float32BufferAttribute(f.position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(f.normal, 3));
  for (let i = 0; i < n; i++) { const c = by[f.role[i]] || by[4]; colour.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  return g;
}

// --- A craft ---------------------------------------------------------------------------------------------------------------------------
let paint = null, cloth = null;
export function craftMaterials() {
  paint ??= new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.03, side: THREE.DoubleSide });
  if (!cloth) { cloth = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, side: THREE.DoubleSide }); cloth.shadowSide = THREE.DoubleSide;
    // (the battens across it, the sleeve round the mast, the seams between them and the hem at the leech)
    const s = attribute('aSail', 'vec2'), row = s.y.mul(5.5).add(s.x.mul(0.35)), off = fract(row).sub(0.5).abs(), batten = smoothstep(0.045, 0.02, off), seam = smoothstep(0.012, 0.004, fract(row.add(0.5)).sub(0.5).abs());
    const edge = smoothstep(0.075, 0.055, s.x).add(smoothstep(0.975, 0.985, s.x)).min(1);
    cloth.colorNode = vec3(batten.mul(0.45).add(seam.mul(0.25)).add(edge.mul(0.55)).min(0.7).oneMinus()); } // (times the sail's own colours)
  return { paint, cloth };
}
const merged = (parts) => { const g = mergeGeometries(parts); for (const p of parts) p.dispose(); return g; };
/** { root, hull, rig, place(s, y, t, { bob }), boomAt(r, out) }: a hull with its rig; `body`: a geometry sitting on it, either tack's */
export function buildCraft(kind, { colour = 0x2f77b8, look = 'white', bodies = null } = {}) {
  const M = craftMaterials(), R = RIGS[kind], root = new THREE.Group(), hull = new THREE.Group();
  root.name = `Craft ${kind}`;
  const shell = new THREE.Mesh(merged(HULLS[kind](colour)), M.paint); shell.castShadow = shell.receiveShadow = true;
  const rig = new THREE.Group(), spars = new THREE.Mesh(merged(R.parts()), M.paint), sail = buildSail(kind, look, M.cloth);
  spars.castShadow = true; rig.rotation.order = 'ZXY'; rig.position.set(0, R.y, R.z); rig.add(spars, sail.mesh);
  hull.rotation.order = 'YXZ'; hull.add(shell, rig); root.add(hull);
  // (the dinghy's sheet, from the boom's end to the traveller: it goes over with the sail)
  const sheet = kind === 'dinghy' ? new THREE.Mesh(clean(painted(new THREE.CylinderGeometry(0.009, 0.009, 1, 4, 1).translate(0, 0.5, 0), 0xe8641e)), M.paint) : null;
  if (sheet) hull.add(sheet);
  // (the tiller's extension and the sheet's end, from the hull into the sailor's hands: grip(), by itself as the others' bodies hold them)
  const lines = kind === 'dinghy' ? [[0.011, 0x1b1d21, TILLER], [0.006, 0xe8641e, BLOCK]].map(([r, hex, from]) => { const m = new THREE.Mesh(clean(painted(new THREE.CylinderGeometry(r, r, 1, 6, 1).translate(0, 0.5, 0), hex)), M.paint); m.position.copy(from); m.castShadow = true; hull.add(m); return m; }) : null;
  const _s = new THREE.Vector3(), _t = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  // (the others' bodies: one for each side, to be shown by the wind's)
  const figures = bodies?.map((g) => { const m = new THREE.Mesh(g, M.paint); m.castShadow = true; m.visible = false; hull.add(m); return m; }) || null;
  const _v = new THREE.Vector3();
  return {
    kind, root, hull, rig, sail, figures,
    /** As the sailor `s` (js/sail-physics.js) has her, on the water at `y`; `crewed` false: nobody aboard to hold her lines */
    place(s, y, t, calm = 0, crewed = true) {
      const board = kind === 'windsurf', wave = (1 - 0.6 * s.plane) * (0.02 + 0.006 * Math.min(8, s.aw)) * (1 - calm), lee = s.beta > 0 ? -1 : 1;
      const lift = 0.1 * s.plane, nose = (board ? 0.09 : 0.07) * Math.min(1, Math.max(0, s.v - 1) / 1.6) * (1 - 0.55 * s.plane);
      hull.position.set(s.x, y + lift + Math.sin(t * 2.1 + s.x * 0.3) * wave - (s.over && !board ? 0.12 : 0), s.z);
      // (the board stays flat, its rig leans; the dinghy heels as one)
      const roll = board ? (s.over ? 0 : s.heel * 0.2 + s.omega * -0.12) : s.heel;
      hull.rotation.set(-nose + Math.sin(t * 1.7 + s.z * 0.2) * wave * 0.6, s.heading, -roll);
      const tilt = board ? (s.over ? Math.sign(s.heel || 1) * (1.52 - 1.3 * s.right) : s.heel * 0.75 - lee * (0.08 + 0.3 * s.crew)) : 0;
      rig.rotation.set(board ? -R.rake - 0.12 * s.plane : -R.rake * 0.4, -s.boom, -tilt);
      sail.set({ belly: Math.max(-1, Math.min(1, s.boom * 6)) * (1 - s.luff) * Math.min(1, 0.45 + s.aw / 12), luff: s.over ? 0 : Math.min(1, s.luff * s.aw / 5), t });
      if (sheet) { rig.updateMatrix(); _t.set(0, 0.5, -2.5).applyMatrix4(rig.matrix); _s.set(Math.max(-0.4, Math.min(0.4, _t.x)), 0.43, -1.86); sheet.position.copy(_s); _t.sub(_s); sheet.scale.y = _t.length() || 1e-3; sheet.quaternion.setFromUnitVectors(UP, _t.normalize()); }
      if (lines) { for (const l of lines) l.visible = crewed && !s.over; this.grip(-lee * 0.25, 0.7, -1.02, 0); this.grip(-lee * 0.23, 0.74, -0.51, 1); }
      if (figures) { figures[0].visible = !s.over && lee > 0; figures[1].visible = !s.over && lee < 0; }
      root.updateMatrixWorld(true);
    },
    /** The dinghy's tiller extension (0) or sheet (1) up to a hand at (x, y, z) of the hull; `past`: m it goes on beyond */
    grip(x, y, z, i, past = i ? 0.02 : 0.09) { const l = lines[i]; _t.set(x, y, z).sub(l.position); l.scale.y = _t.length() + past; l.quaternion.setFromUnitVectors(UP, _t.normalize()); },
    /** A point on the boom `r` m aft of the mast, on the side of the sailor, in the world */
    boomAt(r, side, out) { return kind === 'windsurf' ? out.set(side * 0.24 * (r < 0.75 ? r / 0.75 : (2.02 - r) / 1.27), 1.36, -r).applyMatrix4(rig.matrixWorld) : out.set(0, 0.6, -r).applyMatrix4(rig.matrixWorld); },
    local(x, y, z, out = _v) { return out.set(x, y, z).applyMatrix4(hull.matrixWorld); },
    dispose() { root.removeFromParent(); root.traverse((o) => o.geometry?.dispose()); }
  };
}
/** The body of one of the others on either side of a craft (the wind from the left: sits left, faces right) */
export function crewBodies(kind, colours) {
  const pose = kind === 'windsurf' ? surferPose(0.45) : sailorPose(0.35);
  return [1, -1].map((lee) => bakedBody(pose, colours, lee * Math.PI / 2).translate(kind === 'windsurf' ? -lee * 0.12 : -lee * 0.12, kind === 'windsurf' ? 0.06 : 0.02, kind === 'windsurf' ? -0.5 : -0.75));
}
/** A bare hull lying there (at the wall, on its trolley): the geometry in its own frame, mast and all if `mast` */
export function lyingHull(kind, colour, mast = false) {
  const parts = HULLS[kind](colour);
  if (mast && RIGS[kind]) parts.push(...RIGS[kind].parts().map((g) => g.translate(0, RIGS[kind].y, RIGS[kind].z)));
  return merged(parts);
}
/** A sail rolled out on the rack, standing: its geometry in the pivot's frame */
export function standingSail(look) {
  const s = buildSail('windsurf', look, craftMaterials().cloth);
  const g = s.mesh.geometry.toNonIndexed(); s.mesh.geometry.dispose();
  return clean(g);
}

// --- The white water -----------------------------------------------------------------------------------------------------------------------
/** The daylight on it (it is not lit): js/lake-sport.js sets it */
export const foamLight = uniform(1);
let foam = null;
export function foamMaterial() {
  if (foam) return foam;
  foam = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const a = attribute('aFoam', 'float');
  foam.colorNode = vec4(foamLight.mul(0.93), foamLight.mul(0.97), foamLight, a);
  foam.polygonOffset = true; foam.polygonOffsetFactor = -2; foam.polygonOffsetUnits = -2;
  return foam;
}
/** The trail behind a hull or a board: add(x, z, width, strength) as it goes, update(dt) every frame */
export class FoamTrail {
  constructor(parent, { points = 56, step = 0.7, life = 5, spread = 0.35, y = 0.46 } = {}) {
    Object.assign(this, { points, step, life, spread, y, list: [] });
    const g = new THREE.BufferGeometry(), index = [];
    for (let i = 0; i + 1 < points; i++) for (const o of [0, 2]) { const a = i * 4 + o; index.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points * 12), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aFoam', new THREE.BufferAttribute(new Float32Array(points * 4), 1).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(index); g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, foamMaterial()); this.mesh.name = 'Foam trail'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 3;
    parent.add(this.mesh);
  }
  clear() { this.list.length = 0; this.mesh.geometry.setDrawRange(0, 0); }
  /** (a gap: the board is in the air, on an obstacle) */
  lift() { this.gap = true; }
  add(x, z, width, strength) {
    const last = this.list[0];
    if (last && !this.gap && Math.hypot(x - last.x, z - last.z) < this.step) return;
    let dx = 0, dz = 1;
    if (last) { const d = Math.hypot(x - last.x, z - last.z) || 1; dx = (x - last.x) / d; dz = (z - last.z) / d; }
    this.list.unshift({ x, z, nx: dz, nz: -dx, w: width, k: strength, age: 0, cut: !!this.gap }); this.gap = false;
    if (this.list.length > this.points) this.list.length = this.points;
  }
  update(dt) {
    const { list, mesh, life } = this, P = mesh.geometry.attributes.position, A = mesh.geometry.attributes.aFoam, p = P.array, a = A.array;
    if (!list.length) return;
    for (const q of list) q.age += dt;
    while (list.length && list[list.length - 1].age > life) list.pop();
    list.forEach((q, i) => {
      const w = q.w + q.age * this.spread, fade = q.k * Math.max(0, 1 - q.age / life) ** 1.5, cut = q.cut || (i && list[i - 1].cut) ? 0 : 1, o = i * 12;
      // (two lines that run apart, the water between them already dark again)
      const inner = Math.max(0, w * Math.min(1, q.age * 0.9) - 0.12);
      [w, inner, -inner, -w].forEach((d, k) => { p[o + k * 3] = q.x + q.nx * d; p[o + k * 3 + 1] = this.y; p[o + k * 3 + 2] = q.z + q.nz * d; a[i * 4 + k] = cut * fade * (k === 1 || k === 2 ? 0.75 : 0.25); });
    });
    P.needsUpdate = A.needsUpdate = true;
    mesh.geometry.setDrawRange(0, Math.max(0, list.length - 1) * 12);
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
}
